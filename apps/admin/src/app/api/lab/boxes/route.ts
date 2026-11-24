import { NextResponse } from 'next/server';
import { isWasteClass } from '@/lib/lab/classes';
import { editChanges } from '@/lib/lab/review-actions';
import { ADDED_BOX_MARK, MIN_BOX_SIDE } from '@/lib/lab/relabels';
import type { EditBox } from '@/lib/lab/review';
import { photoEditBoxes } from '@/lib/lab/server/boxedit';
import { datasetById, readRelabels, saveDecisions } from '@/lib/lab/server/data';
import { denyIfNotAdmin } from '@/lib/lab/server/guard';

export const dynamic = 'force-dynamic';

interface Incoming { ref?: unknown; cls?: unknown; box?: { x1?: unknown; y1?: unknown; x2?: unknown; y2?: unknown } }

/**
 * Body: { dataset, photoRef, boxRef (or null), after: [{ ref, cls, box: {x1,y1,x2,y2} }] } = the boxes of the photo after a person
 * edited them (ref null for a box just drawn). The server works out what differs from the boxes training uses now and records it
 * (moved, deleted and added boxes) in ml/relabels/<dataset>.json. Returns { ok, changes } and the photo's boxes afterwards.
 */
export async function POST(request: Request) {
  const deny = await denyIfNotAdmin();
  if (deny) return deny;
  let body: { dataset?: unknown; photoRef?: unknown; boxRef?: unknown; after?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Send JSON.' }, { status: 400 }); }
  const { dataset, photoRef, boxRef } = body;
  if (typeof dataset !== 'string') return NextResponse.json({ error: 'Unknown dataset.' }, { status: 400 });
  if (typeof photoRef !== 'string' || !photoRef) return NextResponse.json({ error: 'photoRef is required.' }, { status: 400 });
  if (!Array.isArray(body.after) || body.after.length > 100) return NextResponse.json({ error: 'after must be a list of at most 100 boxes.' }, { status: 400 });
  try {
    if (!datasetById(dataset)) return NextResponse.json({ error: 'Unknown dataset.' }, { status: 400 });
    const before = photoEditBoxes(dataset, photoRef);
    if (!before) return NextResponse.json({ error: 'That photo is not on this computer.' }, { status: 400 });
    const known = new Set(before.map((b) => b.ref));
    // boxRef is the box under review: one of this photo's boxes, or a box drawn now ("<photo ref>#+<k>").
    const focus = typeof boxRef === 'string' && boxRef ? boxRef : null;
    if (focus && !known.has(focus) && !(focus.startsWith(photoRef + ADDED_BOX_MARK) && /^d+$/.test(focus.slice(photoRef.length + ADDED_BOX_MARK.length)))) {
      return NextResponse.json({ error: 'That box is not on this photo.' }, { status: 400 });
    }
    const after: EditBox[] = [];
    for (const raw of body.after as Incoming[]) {
      const b = raw.box;
      const nums = [b?.x1, b?.y1, b?.x2, b?.y2];
      if (!isWasteClass(raw.cls) || !nums.every((n) => typeof n === 'number' && n >= 0 && n <= 1)) return NextResponse.json({ error: 'Every box needs a class and a box inside the photo.' }, { status: 400 });
      const box = { x1: nums[0] as number, y1: nums[1] as number, x2: nums[2] as number, y2: nums[3] as number };
      if (box.x2 - box.x1 < MIN_BOX_SIDE || box.y2 - box.y1 < MIN_BOX_SIDE) return NextResponse.json({ error: 'A box is too small.' }, { status: 400 });
      const ref = typeof raw.ref === 'string' && known.has(raw.ref) ? raw.ref : null;
      after.push({ ref, cls: raw.cls, box, base: null });
    }
    const changes = editChanges({ photoRef, boxRef: focus }, before, after, readRelabels(dataset));
    if (changes.length) await saveDecisions(dataset, changes);
    return NextResponse.json({ ok: true, changes });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
