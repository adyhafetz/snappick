import fs from 'node:fs';
import path from 'node:path';
import { commonFingerprint, commonPublicFingerprint, commonTestLabels, relabelledTest, parseExperiment, primaryDataset, sortExperiments, testPhotosOf, type ExperimentRow } from '@/lib/lab/experiments';
import { FINAL_SETUP } from '@/lib/lab/final-setup';
import { publicTestFingerprint } from '@/lib/lab/test-set';
import { PATHS } from '@/lib/lab/server/data';
import { hasModelFile } from '@/lib/lab/server/register';
import { respond } from '@/lib/lab/server/respond';

export const dynamic = 'force-dynamic';

/** The model bundled in the app, from its manifest: shown as a reference line (it was scored on its own test photos). */
function liveModel() {
  try {
    const file = path.resolve(process.cwd(), '..', 'mobile', 'assets', 'models', 'model_manifest.json');
    const m = JSON.parse(fs.readFileSync(file, 'utf8')) as { version?: string; metrics?: { map50?: number; per_class_ap?: Record<string, number>; model_size_bytes?: number; source?: string }; dataset_version?: string };
    return { version: m.version ?? 'v0', map50: m.metrics?.map50 ?? null, perClass: m.metrics?.per_class_ap ?? {}, sizeBytes: m.metrics?.model_size_bytes ?? null, source: m.metrics?.source ?? null, built: m.dataset_version ?? null };
  } catch {
    return null;
  }
}

/**
 * The fingerprint of a run's test photos from the six public datasets alone. A run without SnapPick test photos has the
 * same fingerprint as its full one; a retrain needs its saved test photo list (ml/data/models/<run>/<run>_test_set.txt).
 */
function publicFingerprintOf(row: ExperimentRow): string | null {
  const r = row.result;
  if (!r) return null;
  if ((r.test_photos?.[FINAL_SETUP.poolDataset] ?? 0) <= 0) return r.test_set_fingerprint;
  try {
    return publicTestFingerprint(fs.readFileSync(path.join(PATHS.models, r.experiment, `${r.experiment}_test_set.txt`), 'utf8'));
  } catch {
    return null;
  }
}

export async function GET() {
  return respond(() => {
    const files = fs.existsSync(PATHS.experiments) ? fs.readdirSync(PATHS.experiments).filter((f) => f.endsWith('.json')) : [];
    const rows = sortExperiments(files.map((f) => parseExperiment(f, fs.readFileSync(path.join(PATHS.experiments, f), 'utf8'))));
    const publics = rows.map(publicFingerprintOf);
    const common = { full: commonFingerprint(rows), public: publics.includes(FINAL_SETUP.publicTestFingerprint) ? FINAL_SETUP.publicTestFingerprint : commonPublicFingerprint(publics) };
    const labels = commonTestLabels(rows, common.full);
    return {
      rows: rows.map((r, i) => ({
        ...r,
        hasModel: r.result ? hasModelFile(r.result.experiment) : false,
        testPhotos: !r.result ? null : relabelledTest(r, common.full, labels) ? 'other' : testPhotosOf(r.result.test_set_fingerprint, publics[i], common),
      })),
      fingerprint: common.full,
      publicFingerprint: common.public,
      primary: primaryDataset(rows),
      live: liveModel(),
    };
  });
}
