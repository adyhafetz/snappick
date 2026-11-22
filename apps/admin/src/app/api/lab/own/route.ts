import { CLASSES } from '@/lib/lab/classes';
import { deleteOwn, importOwnFolder, importOwnPhoto, readOwn, saveOwnLabel, suggestOwnItems } from '@/lib/lab/server/local-photos';
import { respond } from '@/lib/lab/server/respond';

export const dynamic = 'force-dynamic';

const summary = (photos: ReturnType<typeof readOwn>) => ({
  classes: CLASSES,
  photos: photos.map((p) => ({ ...p, sig: undefined })),
  groups: new Set(photos.map((p) => p.group)).size,
  labelled: photos.filter((p) => p.cls && p.box && !p.skipped).length,
});

/** Your own photos with their groups, classes and boxes. */
export async function GET() {
  return respond(() => summary(readOwn()));
}

/** Either JSON { folder } (add every photo in a folder on this computer), JSON { suggestItems: true } (group all photos into items again from their colours), or form fields "file" (one or more photos) and "takenAt" (one number per file, milliseconds, may be empty). Adds the photos. */
export async function POST(request: Request) {
  return respond(async () => {
    if ((request.headers.get('content-type') ?? '').includes('application/json')) {
      const body = (await request.json()) as { folder?: unknown; suggestItems?: unknown };
      if (body.suggestItems === true) return summary(suggestOwnItems());
      if (typeof body.folder !== 'string') throw new Error('Which folder?');
      const done = await importOwnFolder(body.folder.trim());
      return { added: done.added, failed: done.failed, ...summary(readOwn()) };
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
    return { added: added.length, failed, ...summary(readOwn()) };
  }, 400);
}

/** Body: { stem, cls?, box?, skipped?, newItem?, wholeGroup? }. Saves what was chosen for one photo; newItem says whether it starts a new item or shows the same item as the photo before it; with wholeGroup the class goes to every shot of that item. */
export async function PUT(request: Request) {
  return respond(async () => {
    const body = (await request.json()) as { stem?: unknown; cls?: unknown; box?: unknown; skipped?: unknown; newItem?: unknown; wholeGroup?: unknown };
    if (typeof body.stem !== 'string') throw new Error('Which photo?');
    return summary(saveOwnLabel(body.stem, { cls: body.cls, box: body.box, skipped: body.skipped, newItem: body.newItem }, body.wholeGroup === true));
  }, 400);
}

/** Body: { stem }. Removes a photo. */
export async function DELETE(request: Request) {
  return respond(async () => {
    const body = (await request.json()) as { stem?: unknown };
    if (typeof body.stem !== 'string') throw new Error('Which photo?');
    return summary(deleteOwn(body.stem));
  }, 400);
}
