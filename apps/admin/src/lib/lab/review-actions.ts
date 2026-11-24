import type { WasteClass } from './classes';
import { addedBoxRef, ADDED_BOX_MARK, formatBoxDecision, parseBoxDecision, type Relabels } from './relabels';
import type { Box, Decision, EditBox, ReviewItem } from './review';

/** One change to a decisions file: set a value, or remove the decision when value is null. */
export interface DecisionChange {
  scope: 'photos' | 'boxes';
  ref: string;
  value: string | null;
}

const BOX_TOLERANCE = 0.0005;
const sameBox = (a: Box, b: Box) =>
  Math.abs(a.x1 - b.x1) < BOX_TOLERANCE && Math.abs(a.y1 - b.y1) < BOX_TOLERANCE && Math.abs(a.x2 - b.x2) < BOX_TOLERANCE && Math.abs(a.y2 - b.y2) < BOX_TOLERANCE;

/**
 * What to record after the boxes of a photo were edited. `before` = the boxes shown when the editor opened (decisions applied),
 * `after` = what is on screen now. Dataset boxes are compared with what the dataset itself has, so putting a box back to its
 * original removes its decision; deleted boxes become "delete"; boxes drawn now become added boxes ("<photo ref>#+<k>").
 * The item itself is also marked as done (a box item with "keep", a missing-box photo with a photo "keep").
 */
export function editChanges(item: Pick<ReviewItem, 'photoRef' | 'boxRef'>, before: EditBox[], after: EditBox[], rel: Relabels): DecisionChange[] {
  const changes: DecisionChange[] = [];
  const touched = new Set<string>();
  const set = (ref: string, value: string | null) => { changes.push({ scope: 'boxes', ref, value }); touched.add(ref); };
  const stillThere = new Map(after.filter((e) => e.ref).map((e) => [e.ref as string, e]));

  for (const b of before) {
    if (!b.ref) continue;
    const e = stillThere.get(b.ref);
    if (!e) { set(b.ref, b.base ? 'delete' : null); continue; }
    if (b.base) {
      const clsChanged = e.cls !== b.base.cls, moved = !sameBox(e.box, b.base.box);
      const value = moved ? formatBoxDecision(clsChanged ? e.cls : null, e.box) : clsChanged ? e.cls : null;
      if (value !== (rel.boxes[b.ref] ?? null)) set(b.ref, value);
    } else if (e.cls !== b.cls || !sameBox(e.box, b.box)) {
      set(b.ref, formatBoxDecision(e.cls, e.box));
    }
  }

  // Added boxes: the next free number, counting every added box this photo has ever had in the file.
  let k = 0;
  for (const ref of Object.keys(rel.boxes)) {
    if (ref.startsWith(item.photoRef + ADDED_BOX_MARK)) k = Math.max(k, Number(ref.slice(item.photoRef.length + ADDED_BOX_MARK.length)) || 0);
  }
  for (const e of after) {
    if (e.ref) continue;
    k += 1;
    set(addedBoxRef(item.photoRef, k), formatBoxDecision(e.cls, e.box));
  }

  if (item.boxRef) {
    if (!touched.has(item.boxRef) && !rel.boxes[item.boxRef]) set(item.boxRef, 'keep');
  } else if (!rel.photos[item.photoRef]) {
    changes.push({ scope: 'photos', ref: item.photoRef, value: 'keep' });
  }
  return changes;
}

/** The chip choice: a class, or "none" for "nothing here". */
export type Choice = WasteClass | 'none';

export interface DecisionRequest {
  dataset: string;
  scope: 'photos' | 'boxes';
  ref: string;
  value: string | null;
}

/** Save: box items record the chosen class (or remove the box); "item without a box" keeps the photo. */
export function confirmRequest(item: ReviewItem, choice: Choice | null): DecisionRequest | null {
  if (!item.boxRef) return { dataset: item.source, scope: 'photos', ref: item.photoRef, value: 'keep' };
  if (!choice) return null;
  return { dataset: item.source, scope: 'boxes', ref: item.boxRef, value: choice === 'none' ? 'delete' : choice };
}

/** Skip photo: the whole photo is left out of training (an item without a box would teach the model "background"). */
export function discardRequest(item: ReviewItem): DecisionRequest {
  return { dataset: item.source, scope: 'photos', ref: item.photoRef, value: 'drop' };
}

/** Undo: removes whatever was recorded for this item. */
export function undoRequest(item: ReviewItem, decision: Decision): DecisionRequest {
  return { dataset: item.source, scope: decision.scope, ref: decision.scope === 'photos' ? item.photoRef : item.boxRef!, value: null };
}

/** Applies a saved request to the local decision map: a photo decision affects every item of that photo. */
export function applyRequest(items: ReviewItem[], decisions: Record<string, Decision | null>, req: DecisionRequest): Record<string, Decision | null> {
  const next = { ...decisions };
  for (const item of items) {
    if (item.source !== req.dataset) continue;
    const hit = req.scope === 'photos' ? item.photoRef === req.ref : item.boxRef === req.ref;
    if (!hit) continue;
    const current = next[item.id];
    if (req.value === null) {
      if (current?.scope === req.scope) next[item.id] = null;
    } else if (req.scope === 'photos' && (req.value === 'drop' || !item.boxRef)) {
      next[item.id] = { scope: 'photos', value: req.value };
    } else if (req.scope === 'boxes' && current?.value !== 'drop') {
      next[item.id] = { scope: 'boxes', value: req.value };
    }
  }
  return next;
}

/** Index of the next undecided item after `from` (wrapping around), or -1 when everything is decided. */
export function nextUndecided(items: ReviewItem[], decisions: Record<string, Decision | null>, from: number): number {
  for (let k = 1; k <= items.length; k++) {
    const i = (from + k) % items.length;
    if (!decisions[items[i].id]) return i;
  }
  return -1;
}

export function describeDecision(d: Decision | null): string {
  if (!d) return 'Not done yet';
  if (d.scope === 'photos') return d.value === 'drop' ? 'Photo skipped' : 'Photo kept';
  if (d.value === 'delete') return 'Saved: nothing here';
  if (d.value === 'keep') return 'Kept as it was';
  const parsed = parseBoxDecision(d.value);
  if (parsed?.box) return parsed.cls ? `Saved: ${parsed.cls}, box moved` : 'Saved: box moved';
  return `Saved: ${d.value}`;
}
