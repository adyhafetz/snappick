import type { Relabels } from './relabels';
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
  return `/api/image?dataset=${encodeURIComponent(datasetId)}&ref=${encodeURIComponent(photoRef)}`;
}
