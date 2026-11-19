import { respond } from '@/lib/server/respond';
import { cancelColabRun } from '@/lib/server/runs';

export const dynamic = 'force-dynamic';

/** Body: { name }. Stops waiting for a Colab run's results. */
export async function POST(request: Request) {
  return respond(async () => {
    const body = (await request.json()) as { name?: unknown };
    if (typeof body.name !== 'string') throw new Error('Which run?');
    cancelColabRun(body.name);
    return { ok: true };
  }, 400);
}
