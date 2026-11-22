import { augmentFromParams } from '@/lib/lab/pipeline';
import { denyIfNotAdmin } from '@/lib/lab/server/guard';
import { datasetById } from '@/lib/lab/server/data';
import { loadPhoto, mosaicPartners, renderFigure } from '@/lib/lab/server/preprocess';


export const dynamic = 'force-dynamic';

/** The whole preprocessing figure for one photo as one PNG (add &download=1 to save it):
 * ?dataset=<id>&ref=<photo ref>[&aug=<settings JSON>][&name=<pipeline name>]. */
export async function GET(request: Request) {
  const deny = await denyIfNotAdmin();
  if (deny) return deny;
  const params = new URL(request.url).searchParams;
  const ds = datasetById(params.get('dataset') ?? '');
  const ref = params.get('ref') ?? '';
  if (!ds) return new Response('Unknown dataset.', { status: 404 });
  try {
    const photo = await loadPhoto(ds, ref);
    const png = await renderFigure(photo, await mosaicPartners(ds, ref), augmentFromParams(params), (params.get('name') ?? '').slice(0, 60));
    const headers: Record<string, string> = { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' };
    if (params.get('download')) headers['Content-Disposition'] = `attachment; filename="preprocessing-${ds.id}.png"`;
    return new Response(new Uint8Array(png), { headers });
  } catch (e) {
    return new Response(e instanceof Error ? e.message : String(e), { status: 400 });
  }
}
