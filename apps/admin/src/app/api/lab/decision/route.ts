import { NextResponse } from 'next/server';
import { denyIfNotAdmin } from '@/lib/lab/server/guard';
import { isValidDecision } from '@/lib/lab/relabels';
import { datasetById, saveDecision, saveDecisions } from '@/lib/lab/server/data';

export const dynamic = 'force-dynamic';

/**
 * Body: { dataset, scope: "photos" | "boxes", ref, value } (value null removes the decision),
 * or { dataset, changes: [{ scope, ref, value }, ...] } to record several in one write (all or none).
 */
export async function POST(request: Request) {
  const deny = await denyIfNotAdmin();
  if (deny) return deny;
  let body: { dataset?: unknown; scope?: unknown; ref?: unknown; value?: unknown; changes?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Send JSON.' }, { status: 400 });
  }
  const { dataset, scope, ref, value } = body;
  if (typeof dataset !== 'string' || !datasetById(dataset)) return NextResponse.json({ error: 'Unknown dataset.' }, { status: 400 });
  if (Array.isArray(body.changes)) {
    const changes = body.changes as { scope?: unknown; ref?: unknown; value?: unknown }[];
    if (changes.length === 0 || changes.length > 200) return NextResponse.json({ error: 'Send between 1 and 200 changes.' }, { status: 400 });
    for (const c of changes) {
      if ((c.scope !== 'photos' && c.scope !== 'boxes') || typeof c.ref !== 'string' || !c.ref
        || (c.value !== null && (typeof c.value !== 'string' || !isValidDecision(c.scope, c.value, c.ref)))) {
        return NextResponse.json({ error: `Not a valid decision: ${JSON.stringify(c)}` }, { status: 400 });
      }
    }
    try {
      await saveDecisions(dataset, changes as { scope: 'photos' | 'boxes'; ref: string; value: string | null }[]);
      return NextResponse.json({ ok: true });
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
    }
  }
  if (scope !== 'photos' && scope !== 'boxes') return NextResponse.json({ error: 'scope must be photos or boxes.' }, { status: 400 });
  if (typeof ref !== 'string' || !ref) return NextResponse.json({ error: 'ref is required.' }, { status: 400 });
  if (value !== null && (typeof value !== 'string' || !isValidDecision(scope, value, ref))) {
    return NextResponse.json({ error: `Not a valid ${scope} decision.` }, { status: 400 });
  }
  try {
    await saveDecision(dataset, scope, ref, value as string | null);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
