import type { WasteClass } from './classes';
import type { Decision, ReviewItem } from './review';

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
  return `Saved: ${d.value}`;
}
