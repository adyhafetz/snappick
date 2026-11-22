import { deletePipeline, listPipelines, savePipeline } from '@/lib/lab/server/pipelines';
import { respond } from '@/lib/lab/server/respond';

export const dynamic = 'force-dynamic';

/** Every pipeline (built-in first). */
export async function GET() {
  return respond(() => ({ pipelines: listPipelines() }));
}

/** Body: { name, about?, augment, repeat }. Saves (or replaces) the pipeline with that name. */
export async function POST(request: Request) {
  return respond(async () => ({ pipeline: savePipeline(await request.json()) }), 400);
}

/** Body: { id }. Deletes a saved pipeline. */
export async function DELETE(request: Request) {
  return respond(async () => {
    const body = (await request.json()) as { id?: unknown };
    if (typeof body.id !== 'string') throw new Error('Say which pipeline.');
    deletePipeline(body.id);
    return { ok: true };
  }, 400);
}
