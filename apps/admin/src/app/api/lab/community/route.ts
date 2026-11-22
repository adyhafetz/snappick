import { communityStatus, syncCommunity } from '@/lib/lab/server/community';
import { respond } from '@/lib/lab/server/respond';
import { requireAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

/** When the "Photos from the app" dataset was last updated, and what it holds. */
export async function GET() {
  return respond(() => ({ sync: communityStatus() }));
}

/** Copies the shared photos that are ready (no label edit waiting for review) to this computer, as the "Photos from the app" dataset. */
export async function POST() {
  return respond(async () => {
    const admin = await requireAdmin();
    if (!admin.supabase) throw new Error('Sign in as an admin first.');
    return { sync: await syncCommunity(admin.supabase) };
  }, 400);
}
