import { CLASSES } from '@/lib/lab/classes';
import { approveWaiting, deletePhoto, dropInfo, importDropFolder, poolCounts, readPool, saveLabel, suggestOwnItems } from '@/lib/lab/server/pool';
import { respond } from '@/lib/lab/server/respond';

export const dynamic = 'force-dynamic';

const summary = (photos: ReturnType<typeof readPool>) => ({
  classes: CLASSES,
  photos: photos.map((p) => ({ ...p, sig: undefined })),
  counts: poolCounts(photos),
  drop: dropInfo(),
});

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
    const body = (await request.json()) as { stem?: unknown; cls?: unknown; box?: unknown; items?: unknown; status?: unknown; newItem?: unknown; wholeGroup?: unknown; approveWaiting?: { source?: unknown; by?: unknown } };
    if (body.approveWaiting) {
      const { source, by } = body.approveWaiting;
      const done = approveWaiting({
        source: source === 'own' || source === 'app' ? source : undefined,
        by: by === 'me' || by === 'ai' || by === 'claude' || by === 'app' ? by : undefined,
      });
      return { approved: done.approved, ...summary(done.photos) };
    }
    if (typeof body.stem !== 'string') throw new Error('Which photo?');
    return summary(saveLabel(body.stem, { cls: body.cls, box: body.box, items: body.items, status: body.status, newItem: body.newItem }, body.wholeGroup === true));
  }, 400);
}

/** Body: { stem }. Removes a photo. */
export async function DELETE(request: Request) {
  return respond(async () => {
    const body = (await request.json()) as { stem?: unknown };
    if (typeof body.stem !== 'string') throw new Error('Which photo?');
    return summary(deletePhoto(body.stem));
  }, 400);
}
