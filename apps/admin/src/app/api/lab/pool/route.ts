import { CLASSES } from '@/lib/lab/classes';
import { approveWaiting, deletePhoto, importOwnFolder, importOwnPhoto, poolCounts, readPool, saveLabel, suggestOwnItems } from '@/lib/lab/server/pool';
import { respond } from '@/lib/lab/server/respond';

export const dynamic = 'force-dynamic';

const summary = (photos: ReturnType<typeof readPool>) => ({
  classes: CLASSES,
  photos: photos.map((p) => ({ ...p, sig: undefined })),
  counts: poolCounts(photos),
});

/** Every photo of the SnapPick pool with its items, status and source. */
export async function GET() {
  return respond(() => summary(readPool()));
}

/** Either JSON { folder } (add every photo in a folder on this computer), JSON { suggestItems: true } (group the admin's own photos into items again from their colours), or form fields "file" (one or more photos) and "takenAt" (one number per file, milliseconds, may be empty). Adds the photos to the inbox. */
export async function POST(request: Request) {
  return respond(async () => {
    if ((request.headers.get('content-type') ?? '').includes('application/json')) {
      const body = (await request.json()) as { folder?: unknown; suggestItems?: unknown };
      if (body.suggestItems === true) return summary(suggestOwnItems());
      if (typeof body.folder !== 'string') throw new Error('Which folder?');
      const done = await importOwnFolder(body.folder.trim());
      return { added: done.added, failed: done.failed, ...summary(readPool()) };
    }
    const form = await request.formData();
    const files = form.getAll('file').filter((f): f is File => f instanceof File);
    const times = form.getAll('takenAt').map((t) => (typeof t === 'string' && t.trim() && Number.isFinite(Number(t)) ? Number(t) : null));
    if (!files.length) throw new Error('Choose the photos to add.');
    const added: string[] = [];
    const failed: string[] = [];
    // One at a time and oldest first, so shots of the same item land in the same group.
    const order = files.map((f, i) => ({ f, t: times[i] ?? null })).sort((a, b) => (a.t ?? Infinity) - (b.t ?? Infinity));
    for (const { f, t } of order) {
      try {
        added.push((await importOwnPhoto(Buffer.from(await f.arrayBuffer()), t)).stem);
      } catch {
        failed.push(f.name);
      }
    }
    return { added: added.length, failed, ...summary(readPool()) };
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
