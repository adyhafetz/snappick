import { registerCandidate } from '@/lib/lab/server/register';
import { respond } from '@/lib/lab/server/respond';
import { requireAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

/** Body: { run }. Sends a finished run's model to Release as the next candidate version (it does not go live). */
export async function POST(request: Request) {
  return respond(async () => {
    const body = (await request.json()) as { run?: unknown };
    if (typeof body.run !== 'string') throw new Error('Which run?');
    const admin = await requireAdmin();
    if (!admin.supabase) throw new Error('Sign in as an admin first.');
    return registerCandidate(admin.supabase, body.run);
  }, 400);
}
