import { addedBoxes, formatBoxDecision, parseBoxDecision, type Relabels } from './relabels';
import type { WasteClass } from './classes';

/** A box normalised to the whole photo (0..1). */
export interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** "Check after training" queues, filled from the label check of the latest run. */
export const CHECKS = {
  'wrong-class': { issue: 'wrong class?', title: 'Possibly wrong label', question: 'Which is right?' },
  'box-not-found': { issue: 'box not found', title: 'Possibly nothing there', question: 'What is in the box?' },
  'missing-box': { issue: 'missing box?', title: 'Possibly missed item', question: 'Keep or skip this photo?' },
} as const;
export type CheckName = keyof typeof CHECKS;

/** Queue ids: "ask/<dataset id>/<dataset class>" or "check/<check name>". */
export const askQueueId = (datasetId: string, askClass: string) => `ask/${datasetId}/${askClass}`;
export const checkQueueId = (name: CheckName) => `check/${name}`;

export interface ReviewItem {
  id: string;
  queue: string;
  /** The dataset id (its decisions go to ml/relabels/<id>.json). */
  source: string;
  photoRef: string;
  /** The box being judged; null for "item without a box", which is decided per photo. */
  boxRef: string | null;
  imageUrl: string;
  target: Box;
  context: { box: Box; label: string }[];
  /** The part of the photo the model sees, when it is cropped. */
  crop: Box | null;
  /** The question for this item, in plain words. */
  labelText: string;
  suggestion: { cls: WasteClass | ''; confidence: number } | null;
  preselect: WasteClass | null;
  /** Every box of the photo as training would use it now (decisions applied); set when the photo's boxes can be edited. */
  boxes?: EditBox[];
  /** A draft (made by an AI reviewer) for this item. It is only shown; a person's Save is what records anything. */
  draft?: Draft | null;
}

/** One box of a photo in the box editor. base = what the dataset itself has (null for a box a person added). */
export interface EditBox {
  /** The box ref in ml/relabels (dataset box, or "<photo ref>#+<k>" for an added one); null for a box drawn just now. */
  ref: string | null;
  cls: WasteClass;
  box: Box;
  base: { cls: WasteClass; box: Box } | null;
}

/** A draft for an item: add a box, move the box under review, or delete it. */
export interface Draft {
  kind: 'add' | 'move' | 'delete';
  cls: WasteClass | null;
  box: Box | null;
  by: string;
  confidence: string;
  note: string;
}

/** The key of an item in a drafts file (ml/data/review-suggestions/<dataset id>.json). */
export const draftKey = (item: Pick<ReviewItem, 'boxRef' | 'photoRef' | 'target'>): string =>
  item.boxRef ?? `${item.photoRef}|${formatBoxDecision(null, item.target)}`;

/** The boxes of a photo after the saved decisions: deleted ones are gone, moved ones moved, added ones included. */
export function effectiveBoxes(base: { ref: string; cls: WasteClass; box: Box }[], rel: Relabels, photoRef: string): EditBox[] {
  const out: EditBox[] = [];
  for (const b of base) {
    const d = parseBoxDecision(rel.boxes[b.ref]);
    if (d?.delete) continue;
    out.push({ ref: b.ref, cls: d?.cls ?? b.cls, box: d?.box ?? b.box, base: { cls: b.cls, box: b.box } });
  }
  for (const a of addedBoxes(rel, photoRef)) out.push({ ref: a.ref, cls: a.cls, box: a.box, base: null });
  return out;
}

export interface Decision {
  scope: 'photos' | 'boxes';
  value: string;
}

/** The decision already recorded for an item: skipping the photo wins over a box decision. */
export function decisionFor(item: ReviewItem, store: Record<string, Relabels>): Decision | null {
  const rel = store[item.source];
  if (!rel) return null;
  const photo = rel.photos[item.photoRef];
  if (photo === 'drop' || (photo && !item.boxRef)) return { scope: 'photos', value: photo };
  if (item.boxRef && rel.boxes[item.boxRef]) return { scope: 'boxes', value: rel.boxes[item.boxRef] };
  return null;
}

export function imageUrl(datasetId: string, photoRef: string): string {
  return `/api/lab/image?dataset=${encodeURIComponent(datasetId)}&ref=${encodeURIComponent(photoRef)}`;
}
