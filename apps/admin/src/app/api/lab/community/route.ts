import { communityStatus, syncCommunity } from '@/lib/lab/server/community';
import { respond } from '@/lib/lab/server/respond';
import { requireAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

/** When the shared photos were last checked, and what happened. */
export async function GET() {
  return respond(() => ({ sync: communityStatus() }));
}

/** Brings new shared photos (no label edit waiting for review) into the inbox of the SnapPick pool. Photos already there stay as they are. */
export async function POST() {
  return respond(async () => {
    const admin = await requireAdmin();
    if (!admin.supabase) throw new Error('Sign in as an admin first.');
    return { sync: await syncCommunity(admin.supabase) };
  }, 400);
}
