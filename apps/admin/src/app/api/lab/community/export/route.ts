import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/supabase-server';
import { communitySamples, YOLO_CLASSES } from '@/lib/lab/server/community';

/** The ready community photos as JSON (for a look or a backup). Training uses the "Photos from the app" dataset instead. */
export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  try {
    const samples = await communitySamples(auth.supabase);
    if (!samples.length) {
      return NextResponse.json({ samples_count: 0, samples: [], message: 'No consented training images found yet.' });
    }
    return NextResponse.json({
      exported_at: new Date().toISOString(),
      classes: YOLO_CLASSES,
      ready_bucket_size: samples.length,
      samples,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Export failed' }, { status: 500 });
  }
}
