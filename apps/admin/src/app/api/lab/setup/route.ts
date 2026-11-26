import fs from 'node:fs';
import path from 'node:path';
import { parseExperiment } from '@/lib/lab/experiments';
import { FINAL_SETUP } from '@/lib/lab/final-setup';
import { datasets, PATHS } from '@/lib/lab/server/data';
import { poolCounts } from '@/lib/lab/server/pool';
import { respond } from '@/lib/lab/server/respond';

export const dynamic = 'force-dynamic';

/** The reference run's results (null when the file is missing or unreadable: the page then shows no counts). */
function referenceResult() {
  const file = path.join(PATHS.experiments, `${FINAL_SETUP.referenceRun}.json`);
  return fs.existsSync(file) ? parseExperiment(path.basename(file), fs.readFileSync(file, 'utf8')).result : null;
}

/** The locked training setup (read-only) and how many SnapPick photos would join the next retrain. */
export async function GET() {
  return respond(() => {
    const all = datasets();
    const c = poolCounts();
    const ref = referenceResult();
    return {
      setup: { modelName: FINAL_SETUP.modelName, epochs: FINAL_SETUP.epochs, patience: FINAL_SETUP.patience, imgsz: FINAL_SETUP.imgsz, batch: FINAL_SETUP.batch, seed: FINAL_SETUP.seed, recipe: FINAL_SETUP.recipe },
      publicDatasets: FINAL_SETUP.publicDatasets.map((id) => {
        const d = all.find((x) => x.id === id);
        // Photos the study really used: after duplicates and label decisions, not the dataset's published total.
        const train = ref?.train_photos?.[id];
        const test = ref?.test_photos?.[id];
        return { id, name: d?.name ?? id, credit: d?.credit ?? null, train: train ?? null, test: test ?? null };
      }),
      snappick: { approved: c.byStatus.approved, waiting: c.byStatus.new + c.byStatus.labelled, boxes: c.boxes },
    };
  });
}
