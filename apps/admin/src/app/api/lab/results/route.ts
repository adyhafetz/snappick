import fs from 'node:fs';
import path from 'node:path';
import { commonFingerprint, parseExperiment, primaryDataset, sortExperiments } from '@/lib/lab/experiments';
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

export async function GET() {
  return respond(() => {
    const files = fs.existsSync(PATHS.experiments) ? fs.readdirSync(PATHS.experiments).filter((f) => f.endsWith('.json')) : [];
    const rows = sortExperiments(files.map((f) => parseExperiment(f, fs.readFileSync(path.join(PATHS.experiments, f), 'utf8'))));
    return {
      rows: rows.map((r) => ({ ...r, hasModel: r.result ? hasModelFile(r.result.experiment) : false })),
      fingerprint: commonFingerprint(rows),
      primary: primaryDataset(rows),
      live: liveModel(),
    };
  });
}
