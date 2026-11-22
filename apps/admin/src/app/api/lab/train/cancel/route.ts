import { respond } from '@/lib/lab/server/respond';
import { cancelColabRun, cancelWaitingRun, readRuns } from '@/lib/lab/server/runs';

export const dynamic = 'force-dynamic';

/** Body: { name }. Takes a waiting run out of its group's line, or stops waiting for a Colab run's results.
 * A run already training on Kaggle is stopped on Kaggle itself (its API has no cancel). */
export async function POST(request: Request) {
  return respond(async () => {
    const body = (await request.json()) as { name?: unknown };
    if (typeof body.name !== 'string') throw new Error('Which run?');
    const run = readRuns().find((r) => r.name === body.name);
    if (run?.state === 'waiting') cancelWaitingRun(body.name);
    else cancelColabRun(body.name);
    return { ok: true };
  }, 400);
}
