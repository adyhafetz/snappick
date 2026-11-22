import { askable, askAi } from '@/lib/lab/server/ai';
import { poolCounts, readPool } from '@/lib/lab/server/pool';
import { respond } from '@/lib/lab/server/respond';
import { requireAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

/** Body: { stems: [...] } or { all: true } (every photo of your own that has no AI answer yet). Asks the ai-label function and saves what it says. */
export async function POST(request: Request) {
  return respond(async () => {
    const body = (await request.json()) as { stems?: unknown; all?: unknown };
    const admin = await requireAdmin();
    if (!admin.supabase) throw new Error('Sign in as an admin first.');
    const photos = readPool();
    const stems = body.all === true
      ? askable(photos).map((p) => p.stem)
      : Array.isArray(body.stems) && body.stems.every((s) => typeof s === 'string') ? (body.stems as string[]).slice(0, 300) : (() => { throw new Error('Which photos?'); })();
    if (!stems.length) return { asked: 0, failed: [] as { stem: string; error: string }[], counts: poolCounts(photos), photos: photos.map((p) => ({ ...p, sig: undefined })) };
    const outcomes = await askAi(admin.supabase, stems);
    const after = readPool();
    return {
      asked: outcomes.filter((o) => o.ok).length,
      failed: outcomes.filter((o) => !o.ok).map((o) => ({ stem: o.stem, error: o.error ?? 'Failed' })),
      counts: poolCounts(after),
      photos: after.map((p) => ({ ...p, sig: undefined })),
    };
  }, 400);
}
