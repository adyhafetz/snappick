import { CLASSES } from '@/lib/lab/classes';
import { resolveEdits } from '@/lib/lab/server/community';
import { approveWaiting, clearEdits, deletePhoto, dropInfo, importDropFolder, poolCounts, readPool, saveLabel, suggestOwnItems } from '@/lib/lab/server/pool';
import { respond } from '@/lib/lab/server/respond';
import { requireAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

const summary = (photos: ReturnType<typeof readPool>) => ({
  classes: CLASSES,
  photos: photos.map((p) => ({ ...p, sig: undefined })),
  counts: poolCounts(photos),
  drop: dropInfo(),
});

/**
 * Photos from the app can carry label changes that wait for the admin. Approving or rejecting such a photo confirms or discards
 * them in the database. If that fails the photo goes back to the inbox, so nothing is half done.
 */
async function settleEdits(stems: string[], approved: boolean) {
  const withEdits = readPool().filter((p) => stems.includes(p.stem) && p.edits?.length);
  if (!withEdits.length) return;
  const admin = await requireAdmin();
  try {
    if (!admin.supabase) throw new Error('Sign in as an admin first.');
    for (const p of withEdits) {
      await resolveEdits(admin.supabase, p, approved);
      clearEdits(p.stem);
    }
  } catch (e) {
    for (const p of withEdits) {
      const now = readPool().find((x) => x.stem === p.stem);
      if (now?.edits?.length) saveLabel(p.stem, { status: now.items.length ? 'labelled' : 'new' }, false);
    }
    throw e;
  }
}

/** Every photo of the SnapPick pool with its items, status and source. */
export async function GET() {
  return respond(() => summary(readPool()));
}

/** JSON { addFromFolder: true } adds the photos in the drop folder to the inbox (and moves them to "added"), or JSON { suggestItems: true } groups the photos we added into items again from their colours. */
export async function POST(request: Request) {
  return respond(async () => {
    const body = (await request.json()) as { addFromFolder?: unknown; suggestItems?: unknown };
    if (body.suggestItems === true) return summary(suggestOwnItems());
    if (body.addFromFolder !== true) throw new Error('What should be done?');
    const done = await importDropFolder();
    return { added: done.added, failed: done.failed, ...summary(readPool()) };
  }, 400);
}

/**
 * Body: { stem, cls?, box?, items?, status?, newItem?, wholeGroup? } saves what was chosen for one photo (status: 'approved',
 * 'rejected' or 'new'; items replaces all its boxes), or { approveWaiting: { source?, by? } } approves every labelled photo
 * that is waiting.
 */
export async function PUT(request: Request) {
  return respond(async () => {
    const body = (await request.json()) as { stem?: unknown; cls?: unknown; box?: unknown; items?: unknown; status?: unknown; newItem?: unknown; putBack?: unknown; wholeGroup?: unknown; approveWaiting?: { source?: unknown; by?: unknown } };
    if (body.approveWaiting) {
      const { source, by } = body.approveWaiting;
      const done = approveWaiting({
        source: source === 'own' || source === 'app' ? source : undefined,
        by: by === 'me' || by === 'ai' || by === 'claude' || by === 'app' ? by : undefined,
      });
      await settleEdits(done.changed, true);
      return { approved: done.approved, ...summary(readPool()) };
    }
    if (typeof body.stem !== 'string') throw new Error('Which photo?');
    saveLabel(body.stem, { cls: body.cls, box: body.box, items: body.items, status: body.status, newItem: body.newItem, putBack: body.putBack }, body.wholeGroup === true);
    if (body.status === 'approved' || body.status === 'rejected') await settleEdits([body.stem], body.status === 'approved');
    return summary(readPool());
  }, 400);
}

/** Body: { stem }. Removes a photo. */
export async function DELETE(request: Request) {
  return respond(async () => {
    const body = (await request.json()) as { stem?: unknown };
    if (typeof body.stem !== 'string') throw new Error('Which photo?');
    // Like Reject: waiting label changes from the app are discarded in the database before the photo goes.
    await settleEdits([body.stem], false);
    return summary(deletePhoto(body.stem));
  }, 400);
}
