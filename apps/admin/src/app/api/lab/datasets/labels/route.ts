import { datasetById, downloadLabels } from '@/lib/lab/server/data';
import { respond } from '@/lib/lab/server/respond';

export const dynamic = 'force-dynamic';

/** Body: { id }. Downloads a dataset's label files; its photos are downloaded one by one when opened. */
export async function POST(request: Request) {
  return respond(async () => {
    const { id } = (await request.json()) as { id?: string };
    const ds = id ? datasetById(id) : null;
    if (!ds) throw new Error('Unknown dataset.');
    return { photos: await downloadLabels(ds) };
  }, 502);
}
