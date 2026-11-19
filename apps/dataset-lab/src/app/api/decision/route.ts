import { NextResponse } from 'next/server';
import { isValidDecision } from '@/lib/relabels';
import { datasetById, saveDecision } from '@/lib/server/data';

export const dynamic = 'force-dynamic';

/** Body: { dataset, scope: "photos" | "boxes", ref, value } (value null removes the decision). */
export async function POST(request: Request) {
  let body: { dataset?: unknown; scope?: unknown; ref?: unknown; value?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Send JSON.' }, { status: 400 });
  }
  const { dataset, scope, ref, value } = body;
  if (typeof dataset !== 'string' || !datasetById(dataset)) return NextResponse.json({ error: 'Unknown dataset.' }, { status: 400 });
  if (scope !== 'photos' && scope !== 'boxes') return NextResponse.json({ error: 'scope must be photos or boxes.' }, { status: 400 });
  if (typeof ref !== 'string' || !ref) return NextResponse.json({ error: 'ref is required.' }, { status: 400 });
  if (value !== null && (typeof value !== 'string' || !isValidDecision(scope, value))) {
    return NextResponse.json({ error: `Not a valid ${scope} decision.` }, { status: 400 });
  }
  try {
    await saveDecision(dataset, scope, ref, value as string | null);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
