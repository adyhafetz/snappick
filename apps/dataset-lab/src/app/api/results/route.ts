import fs from 'node:fs';
import path from 'node:path';
import { commonFingerprint, parseExperiment, primaryDataset, sortExperiments } from '@/lib/experiments';
import { PATHS } from '@/lib/server/data';
import { respond } from '@/lib/server/respond';

export const dynamic = 'force-dynamic';

export async function GET() {
  return respond(() => {
    const files = fs.existsSync(PATHS.experiments) ? fs.readdirSync(PATHS.experiments).filter((f) => f.endsWith('.json')) : [];
    const rows = sortExperiments(files.map((f) => parseExperiment(f, fs.readFileSync(path.join(PATHS.experiments, f), 'utf8'))));
    return { rows, fingerprint: commonFingerprint(rows), primary: primaryDataset(rows) };
  });
}
