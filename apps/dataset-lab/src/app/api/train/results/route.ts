import { respond } from '@/lib/server/respond';
import { addResultsZip } from '@/lib/server/runs';

export const dynamic = 'force-dynamic';

/** Form field "file": the <run name>_results.zip that the notebook downloads at the end of a Colab run. */
export async function POST(request: Request) {
  return respond(async () => {
    const file = (await request.formData()).get('file');
    if (!(file instanceof File)) throw new Error('Choose the results zip file.');
    return { name: addResultsZip(new Uint8Array(await file.arrayBuffer())) };
  }, 400);
}
