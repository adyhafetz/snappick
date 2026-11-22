import { isWasteClass } from './classes';

/**
 * A relabel file (ml/relabels/<dataset id>.json), read by ml/baseline/baseline_training.ipynb.
 * photos: ref -> "drop" (leave the photo out) | "keep" (checked, fine as it is)
 * boxes:  ref -> a class (use this class) | "delete" (no item there) | "keep"
 * YOLO datasets: photo = path inside the dataset, box = "<path>#<line number>".
 * COCO datasets: photo = "<split>/<image id>", box = "<split>/<annotation id>".
 */
export interface Relabels {
  format: 1;
  photos: Record<string, string>;
  boxes: Record<string, string>;
}

/** A dataset id from ml/datasets.json; its decisions are in ml/relabels/<id>.json. */
export type RelabelFile = string;
export type DecisionScope = 'photos' | 'boxes';

export function emptyRelabels(): Relabels {
  return { format: 1, photos: {}, boxes: {} };
}

export function isValidDecision(scope: DecisionScope, value: string): boolean {
  if (scope === 'photos') return value === 'drop' || value === 'keep';
  return value === 'delete' || value === 'keep' || isWasteClass(value);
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
      if (typeof value !== 'string' || !isValidDecision(scope, value)) {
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
  if (value !== null && !isValidDecision(scope, value)) throw new Error(`Not a valid ${scope} decision: ${value}`);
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
