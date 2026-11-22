import { requireAdmin } from '@/lib/supabase-server';

/** Every lab route calls this first: the middleware already needs a signed-in admin, and this checks again (defence in depth).
 * Returns a ready-made 401/403 response, or null when the caller is an admin. */
export async function denyIfNotAdmin(): Promise<Response | null> {
  const admin = await requireAdmin();
  return admin.response ?? null;
}
