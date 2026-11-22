import { DEFAULT_IMAGE_SIZE, isImageSize, isLength, isModelId, LENGTHS, MODELS } from '@/lib/lab/models';
import { checkRepeat, DEFAULT_PIPELINE, describeChanges } from '@/lib/lab/pipeline';
import { listPipelines } from '@/lib/lab/server/pipelines';
import { datasets } from '@/lib/lab/server/data';
import { kaggleConfig } from '@/lib/lab/server/kaggle';
import { datasetStatus } from '@/lib/lab/server/overview';
import { respond } from '@/lib/lab/server/respond';
import { uploadLinks } from '@/lib/lab/server/uploads';
import { requireAdmin } from '@/lib/supabase-server';
import { readRuns, refreshRuns, startColabRun, startGroup, startRun } from '@/lib/lab/server/runs';

export const dynamic = 'force-dynamic';

/** Models, lengths, recipes, datasets and runs; also checks unfinished runs on Kaggle, downloads finished results and starts the next waiting run. */
export async function GET() {
  return respond(async () => {
    const cfg = kaggleConfig();
    let warning: string | null = null;
    const runs = (await refreshRuns().catch((e) => {
      warning = `Could not reach Kaggle just now: ${e instanceof Error ? e.message : e}`;
      return readRuns();
    })).slice(0, 12);
    return {
      warning,
      kaggle: cfg ? { url: cfg.url } : null,
      models: MODELS,
      lengths: LENGTHS,
      pipelines: listPipelines().map((p) => ({ id: p.id, name: p.name, about: p.about || describeChanges(p), builtin: !!p.builtin, repeat: p.repeat })),
      datasets: datasets().map(datasetStatus).map((d) => ({ id: d.id, name: d.name, ready: d.ready, waitingPhotos: d.waitingPhotos, available: d.available })),
      runs,
    };
  });
}

/** Body: { model | models, epochs, datasets: [ids], platform: 'kaggle' | 'colab', imgsz?: 384 | 512, pipeline?: <id>, repeat?: { <dataset id>: 1-5 } }.
 * "models" (two or more) trains them all one after another on exactly the same settings (Kaggle only). Colab returns the notebook to open there. */
export async function POST(request: Request) {
  return respond(async () => {
    const body = (await request.json()) as { model?: unknown; models?: unknown; epochs?: unknown; datasets?: unknown; platform?: unknown; imgsz?: unknown; pipeline?: unknown; repeat?: unknown };
    if (!isLength(body.epochs)) throw new Error('Pick a training length.');
    if (!Array.isArray(body.datasets) || !body.datasets.every((d) => typeof d === 'string')) throw new Error('Pick the datasets.');
    const imgsz = body.imgsz === undefined ? DEFAULT_IMAGE_SIZE : body.imgsz;
    if (!isImageSize(imgsz)) throw new Error('Pick a picture size.');
    const pipelineId = body.pipeline === undefined ? DEFAULT_PIPELINE : body.pipeline;
    if (typeof pipelineId !== 'string') throw new Error('Pick a recipe.');
    const repeat = body.repeat === undefined ? undefined : (() => { checkRepeat(body.repeat); return body.repeat as Record<string, number>; })();
    const datasetIds = body.datasets as string[];
    // Photos made on this computer (your own, from the app) travel to the run through a private download link.
    const local = datasets().filter((d) => datasetIds.includes(d.id) && d.source.type === 'upload');
    let urls: Record<string, string> | undefined;
    if (local.length) {
      const admin = await requireAdmin();
      if (!admin.supabase) throw new Error('Sign in as an admin to upload photos for a run.');
      urls = await uploadLinks(admin.supabase, local);
    }
    const opts = { imgsz, pipelineId, repeat, urls };
    if (Array.isArray(body.models)) {
      if (body.platform !== 'kaggle') throw new Error('Training several models in turn works on Kaggle.');
      if (!body.models.every(isModelId)) throw new Error('Unknown model.');
      return { runs: await startGroup(body.models, body.epochs, datasetIds, opts) };
    }
    if (!isModelId(body.model)) throw new Error('Pick a model.');
    if (body.platform === 'colab') return startColabRun(body.model, body.epochs, datasetIds, opts);
    if (body.platform !== 'kaggle') throw new Error('Pick Kaggle or Colab.');
    return { run: await startRun(body.model, body.epochs, datasetIds, opts) };
  }, 400);
}
