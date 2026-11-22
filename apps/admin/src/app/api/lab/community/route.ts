import { communityStatus, pendingShared, syncCommunity } from '@/lib/lab/server/community';
import { respond } from '@/lib/lab/server/respond';
import { requireAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

/** When the shared photos were last checked, what happened, and how many new ones wait (null when that cannot be asked, for example when signed out). */
export async function GET() {
  return respond(async () => {
    let pending: number | null = null;
    try {
      const admin = await requireAdmin();
      if (admin.supabase) pending = await pendingShared(admin.supabase);
    } catch {
      pending = null;
    }
    return { sync: communityStatus(), pending };
  });
}

/** Brings new shared photos (no label edit waiting for review) into the inbox of the SnapPick pool. Photos already there stay as they are. */
export async function POST() {
  return respond(async () => {
    const admin = await requireAdmin();
    if (!admin.supabase) throw new Error('Sign in as an admin first.');
    return { sync: await syncCommunity(admin.supabase) };
  }, 400);
}
