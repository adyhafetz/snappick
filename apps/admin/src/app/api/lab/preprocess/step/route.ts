import { augmentFromParams } from '@/lib/lab/pipeline';
import { denyIfNotAdmin } from '@/lib/lab/server/guard';
import { stepsFor } from '@/lib/lab/preprocess';
import { datasetById } from '@/lib/lab/server/data';
import { loadPhoto, mosaicPartners, renderStep } from '@/lib/lab/server/preprocess';

export const dynamic = 'force-dynamic';

/** One step of the preprocessing figure for one photo, as a PNG: ?dataset=<id>&ref=<photo ref>&step=<step id>[&aug=<settings JSON>]. */
export async function GET(request: Request) {
  const deny = await denyIfNotAdmin();
  if (deny) return deny;
  const params = new URL(request.url).searchParams;
  const ds = datasetById(params.get('dataset') ?? '');
  const ref = params.get('ref') ?? '';
  const step = params.get('step') ?? '';
  if (!ds) return new Response('Unknown dataset.', { status: 404 });
  try {
    const augment = augmentFromParams(params);
    if (!stepsFor(ds.prepare, augment).some((s) => s.id === step)) return new Response('Unknown step (or it is switched off).', { status: 400 });
    const photo = await loadPhoto(ds, ref);
    const others = step === 'aug-mosaic' || step === 'aug-mixup' ? await mosaicPartners(ds, ref) : [];
    const png = await renderStep(photo, step, others, augment);
    return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' } });
  } catch (e) {
    return new Response(e instanceof Error ? e.message : String(e), { status: 400 });
  }
}
