import { FINAL_SETUP, retrainDatasets } from '@/lib/lab/final-setup';
import { datasets } from '@/lib/lab/server/data';
import { kaggleConfig } from '@/lib/lab/server/kaggle';
import { poolCounts } from '@/lib/lab/server/pool';
import { respond } from '@/lib/lab/server/respond';
import { uploadLinks } from '@/lib/lab/server/uploads';
import { getPipeline, listPipelines } from '@/lib/lab/server/pipelines';
import { requireAdmin } from '@/lib/supabase-server';
import { readRuns, refreshRuns, startRetrain } from '@/lib/lab/server/runs';

export const dynamic = 'force-dynamic';

/** The locked setup, the SnapPick photos that would join, and the runs; also checks the unfinished run on Kaggle and downloads finished results. */
export async function GET() {
  return respond(async () => {
    const cfg = kaggleConfig();
    let warning: string | null = null;
    const runs = (await refreshRuns().catch((e) => {
      warning = `Could not reach Kaggle just now: ${e instanceof Error ? e.message : e}`;
      return readRuns();
    })).slice(0, 12);
    const c = poolCounts();
    return {
      warning,
      kaggle: cfg ? { url: cfg.url } : null,
      setup: { modelName: FINAL_SETUP.modelName, epochs: FINAL_SETUP.epochs, imgsz: FINAL_SETUP.imgsz, batch: FINAL_SETUP.batch, seed: FINAL_SETUP.seed, recipe: FINAL_SETUP.recipe, publicDatasets: FINAL_SETUP.publicDatasets.length },
      snappick: { approved: c.byStatus.approved, waiting: c.byStatus.new + c.byStatus.labelled },
      recipes: listPipelines().map((p) => ({ id: p.id, name: p.name, about: p.about })),
      runs,
    };
  });
}

/** Starts the retrain. The only choice is the recipe ({ recipe: id }, default standard); the rest of the setup is locked (FINAL_SETUP) and every approved SnapPick photo joins. */
export async function POST(request: Request) {
  return respond(async () => {
    const body = (await request.json().catch(() => ({}))) as { recipe?: unknown };
    // An unknown recipe is refused before any photo is uploaded.
    const recipeId = getPipeline(typeof body.recipe === 'string' ? body.recipe : FINAL_SETUP.recipe).id;
    const approved = poolCounts().byStatus.approved;
    if (approved < 1) throw new Error('Approve at least one SnapPick photo in Review first: a retrain is the locked setup plus those photos.');
    const ids = retrainDatasets(approved);
    // Photos made on this computer (your own, from the app) travel to the run through a private download link.
    const local = datasets().filter((d) => ids.includes(d.id) && d.source.type === 'upload');
    let urls: Record<string, string> | undefined;
    if (local.length) {
      const admin = await requireAdmin();
      if (!admin.supabase) throw new Error('Sign in as an admin to upload photos for a run.');
      urls = await uploadLinks(admin.supabase, local);
    }
    return { run: await startRetrain(ids, { recipeId, urls }) };
  }, 400);
}
