import { datasets } from '@/lib/lab/server/data';
import { sampleRefs } from '@/lib/lab/server/preprocess';
import { respond } from '@/lib/lab/server/respond';
import { stepsFor } from '@/lib/lab/preprocess';

export const dynamic = 'force-dynamic';

/** The datasets, and (with ?dataset=<id>&seed=<n>) twelve random photos that training uses, to pick one to look at. */
export async function GET(request: Request) {
  return respond(async () => {
    const params = new URL(request.url).searchParams;
    const all = datasets();
    const list = all.map((d) => ({ id: d.id, name: d.name, prepare: d.prepare ?? 'as-is', steps: stepsFor(d.prepare) }));
    const ds = all.find((d) => d.id === params.get('dataset'));
    if (!ds) return { datasets: list, samples: [] };
    const seed = Number(params.get('seed') ?? 1) || 1;
    return { datasets: list, samples: sampleRefs(ds, seed, 12, 2) };
  });
}
