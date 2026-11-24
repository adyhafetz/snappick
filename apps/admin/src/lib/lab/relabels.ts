import { isWasteClass, type WasteClass } from './classes';
import type { Box } from './review';

/**
 * A relabel file (ml/relabels/<dataset id>.json), read by ml/baseline/baseline_training.ipynb.
 * photos: ref -> "drop" (leave the photo out) | "keep" (checked, fine as it is)
 * boxes:  ref -> a class (use this class) | "delete" (no item there) | "keep"
 *              | "<class>@x1,y1,x2,y2" or "@x1,y1,x2,y2" (use this box, optionally with this class)
 * YOLO datasets: photo = path inside the dataset, box = "<path>#<line number>".
 * COCO datasets: photo = "<split>/<image id>", box = "<split>/<annotation id>".
 * A box that is not in the dataset yet is added with the ref "<photo ref>#+<k>" (k = 1, 2, ...) and the value
 * "<class>@x1,y1,x2,y2" (class and box are both required).
 * Coordinates are fractions of the whole photo (0..1) as it is stored, before any centre crop.
 */
export interface Relabels {
  format: 1;
  photos: Record<string, string>;
  boxes: Record<string, string>;
}

export type DecisionScope = 'photos' | 'boxes';

/** Marks a box ref that adds a box: "<photo ref>#+1". */
export const ADDED_BOX_MARK = '#+';
export const isAddedBoxRef = (ref: string) => ref.includes(ADDED_BOX_MARK);
export const addedBoxRef = (photoRef: string, k: number) => `${photoRef}${ADDED_BOX_MARK}${k}`;

/** The smallest box side (as a fraction of the photo) that is accepted. */
export const MIN_BOX_SIDE = 0.005;

export interface BoxDecision {
  /** The class the decision sets, or null when it leaves the class as it is. */
  cls: WasteClass | null;
  /** The box the decision sets, or null when it leaves the geometry as it is. */
  box: Box | null;
  delete: boolean;
}

const GEOMETRY = /^([a-z_]*)@(\d*\.?\d+),(\d*\.?\d+),(\d*\.?\d+),(\d*\.?\d+)$/;

/** Reads a box decision; returns null when the value is not understood. A missing value means no decision. */
export function parseBoxDecision(value: string | undefined | null): BoxDecision | null {
  if (value === undefined || value === null || value === '' || value === 'keep') return { cls: null, box: null, delete: false };
  if (value === 'delete') return { cls: null, box: null, delete: true };
  if (isWasteClass(value)) return { cls: value, box: null, delete: false };
  const m = GEOMETRY.exec(value);
  if (!m) return null;
  if (m[1] && !isWasteClass(m[1])) return null;
  const [x1, y1, x2, y2] = m.slice(2).map(Number);
  if (![x1, y1, x2, y2].every((n) => n >= 0 && n <= 1)) return null;
  if (x2 - x1 < MIN_BOX_SIDE || y2 - y1 < MIN_BOX_SIDE) return null;
  return { cls: (m[1] || null) as WasteClass | null, box: { x1, y1, x2, y2 }, delete: false };
}

/** The text form of a box decision (4 decimals). Class null leaves the class as it is. */
export function formatBoxDecision(cls: WasteClass | null, box: Box): string {
  const n = (v: number) => String(Math.round(Math.min(1, Math.max(0, v)) * 10000) / 10000);
  return `${cls ?? ''}@${n(box.x1)},${n(box.y1)},${n(box.x2)},${n(box.y2)}`;
}

/** The class a box decision sets (null = none), for counting and display. */
export function decisionClass(value: string | undefined | null): WasteClass | null {
  return parseBoxDecision(value)?.cls ?? null;
}

export interface AddedBox { ref: string; cls: WasteClass; box: Box }

/** The boxes a person added to one photo (refs "<photo ref>#+<k>"), in order of k. Invalid ones are skipped. */
export function addedBoxes(rel: Relabels, photoRef: string): AddedBox[] {
  const prefix = photoRef + ADDED_BOX_MARK;
  const out: { k: number; item: AddedBox }[] = [];
  for (const [ref, value] of Object.entries(rel.boxes)) {
    if (!ref.startsWith(prefix)) continue;
    const k = Number(ref.slice(prefix.length));
    const d = parseBoxDecision(value);
    if (!Number.isInteger(k) || k < 1 || !d || !d.cls || !d.box) continue;
    out.push({ k, item: { ref, cls: d.cls, box: d.box } });
  }
  return out.sort((a, b) => a.k - b.k).map((o) => o.item);
}

export function emptyRelabels(): Relabels {
  return { format: 1, photos: {}, boxes: {} };
}

export function isValidDecision(scope: DecisionScope, value: string, ref?: string): boolean {
  if (scope === 'photos') return value === 'drop' || value === 'keep';
  const d = parseBoxDecision(value);
  if (!d) return false;
  // An added box needs both its class and its box.
  if (ref && isAddedBoxRef(ref)) return !!d.cls && !!d.box;
  return true;
}

/** Parses a relabel file; throws with a clear message when it cannot be used. */
export function parseRelabels(text: string, name: string): Relabels {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`${name} is not valid JSON.`);
  }
  const d = data as Partial<Relabels>;
  if (!d || d.format !== 1) throw new Error(`${name}: unsupported format (expected "format": 1).`);
  const out = emptyRelabels();
  for (const scope of ['photos', 'boxes'] as const) {
    for (const [ref, value] of Object.entries(d[scope] ?? {})) {
      if (typeof value !== 'string' || !isValidDecision(scope, value, ref)) {
        throw new Error(`${name}: decision not understood for ${ref}: ${JSON.stringify(value)}`);
      }
      out[scope][ref] = value;
    }
  }
  return out;
}

/** Returns a new object with one decision set, or removed when value is null. */
export function withDecision(rel: Relabels, scope: DecisionScope, ref: string, value: string | null): Relabels {
  if (!ref) throw new Error('A decision needs a reference.');
  if (value !== null && !isValidDecision(scope, value, ref)) throw new Error(`Not a valid ${scope} decision: ${value}`);
  const next: Relabels = { format: 1, photos: { ...rel.photos }, boxes: { ...rel.boxes } };
  if (value === null) delete next[scope][ref];
  else next[scope][ref] = value;
  return next;
}

/** Stable JSON (keys sorted) so the file's history in Git shows exactly which decisions changed. */
export function serializeRelabels(rel: Relabels): string {
  const sorted = (o: Record<string, string>) =>
    Object.fromEntries(Object.keys(o).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map((k) => [k, o[k]]));
  return JSON.stringify({ format: 1, photos: sorted(rel.photos), boxes: sorted(rel.boxes) }, null, 2) + '\n';
}
