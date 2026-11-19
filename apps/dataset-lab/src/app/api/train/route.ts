import { DEFAULT_IMAGE_SIZE, isImageSize, isLength, isModelId, LENGTHS, MODELS } from '@/lib/models';
import { DEFAULT_PIPELINE, describeChanges } from '@/lib/pipeline';
import { listPipelines } from '@/lib/server/pipelines';
import { datasets } from '@/lib/server/data';
import { kaggleConfig } from '@/lib/server/kaggle';
import { datasetStatus } from '@/lib/server/overview';
import { respond } from '@/lib/server/respond';
import { readRuns, refreshRuns, startColabRun, startRun } from '@/lib/server/runs';

export const dynamic = 'force-dynamic';

/** Models, lengths, datasets and runs; also checks unfinished runs on Kaggle and downloads finished results. */
export async function GET() {
  return respond(async () => {
    const cfg = kaggleConfig();
    let warning: string | null = null;
    const runs = (await refreshRuns().catch((e) => {
      warning = `Could not reach Kaggle just now: ${e instanceof Error ? e.message : e}`;
      return readRuns();
    })).slice(0, 10);
    return {
      warning,
      kaggle: cfg ? { url: cfg.url } : null,
      models: MODELS,
      lengths: LENGTHS,
      pipelines: listPipelines().map((p) => ({ id: p.id, name: p.name, about: p.about || describeChanges(p), builtin: !!p.builtin })),
      datasets: datasets().map(datasetStatus).map((d) => ({ id: d.id, name: d.name, ready: d.ready, waitingPhotos: d.waitingPhotos, available: d.available })),
      runs,
    };
  });
}

/** Body: { model, epochs, datasets: [ids], platform: 'kaggle' | 'colab', imgsz?: 384 | 512, pipeline?: <pipeline id> }. Colab returns the notebook to open there. */
export async function POST(request: Request) {
  return respond(async () => {
    const body = (await request.json()) as { model?: unknown; epochs?: unknown; datasets?: unknown; platform?: unknown; imgsz?: unknown; pipeline?: unknown };
    if (!isModelId(body.model)) throw new Error('Pick a model.');
    if (!isLength(body.epochs)) throw new Error('Pick a training length.');
    if (!Array.isArray(body.datasets) || !body.datasets.every((d) => typeof d === 'string')) throw new Error('Pick the datasets.');
    const imgsz = body.imgsz === undefined ? DEFAULT_IMAGE_SIZE : body.imgsz;
    if (!isImageSize(imgsz)) throw new Error('Pick a picture size.');
    const pipeline = body.pipeline === undefined ? DEFAULT_PIPELINE : body.pipeline;
    if (typeof pipeline !== 'string') throw new Error('Pick a pipeline.');
    if (body.platform === 'colab') return startColabRun(body.model, body.epochs, body.datasets as string[], imgsz, pipeline);
    if (body.platform !== 'kaggle') throw new Error('Pick Kaggle or Colab.');
    return { run: await startRun(body.model, body.epochs, body.datasets as string[], imgsz, pipeline) };
  }, 400);
}
