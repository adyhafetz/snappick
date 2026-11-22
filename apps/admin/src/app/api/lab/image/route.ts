import fs from 'node:fs';
import { denyIfNotAdmin } from '@/lib/lab/server/guard';
import path from 'node:path';
import { datasetById, photoFile } from '@/lib/lab/server/data';
import { turnedToLabels } from '@/lib/lab/server/photo';

export const dynamic = 'force-dynamic';

const TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.bmp': 'image/bmp',
};

/** Serves a dataset photo by its ref (downloading it first for Hugging Face datasets). */
export async function GET(request: Request) {
  const deny = await denyIfNotAdmin();
  if (deny) return deny;
  const params = new URL(request.url).searchParams;
  const ds = datasetById(params.get('dataset') ?? '');
  if (!ds) return new Response('Unknown dataset.', { status: 404 });
  let file: string | null;
  try {
    file = await photoFile(ds, params.get('ref') ?? '');
  } catch (e) {
    return new Response(`Could not download the photo: ${e instanceof Error ? e.message : e}`, { status: 502 });
  }
  if (!file || !fs.existsSync(file)) return new Response('Photo not found on this computer.', { status: 404 });
  // Revalidate every time (cheap 304 when unchanged), so a photo never shows stale after the data folder changes.
  const stat = fs.statSync(file);
  const etag = `"${stat.size.toString(36)}-${Math.round(stat.mtimeMs).toString(36)}-${ds.labels === 'coco' ? ds.sidewaysPhotos ?? '' : ''}"`;
  const headers = { ETag: etag, 'Cache-Control': 'no-cache' };
  if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
  const turned = await turnedToLabels(ds, params.get('ref') ?? '', file);
  if (turned) return new Response(new Uint8Array(turned), { headers: { ...headers, 'Content-Type': 'image/jpeg' } });
  return new Response(fs.readFileSync(file), {
    headers: { ...headers, 'Content-Type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream' },
  });
}
