import { CLASSES, type WasteClass } from './classes';

export type Box = [number, number, number, number];
/** Where a photo came from: added by the admin, or shared by someone using the app. */
export type PhotoSource = 'own' | 'app';
/** new: no label yet. labelled: has boxes, waiting for the admin. approved: in the training pool. rejected: never used. */
export type PhotoStatus = 'new' | 'labelled' | 'approved' | 'rejected';
/** Who made the current label: the admin, an AI model, Claude in a coding session, or the app's own detector (as people saw it). */
export type LabelledBy = 'me' | 'ai' | 'claude' | 'app';

export interface PhotoItem {
  cls: WasteClass;
  /** x1, y1, x2, y2, each 0 to 1 of the photo. */
  box: Box;
  /** The detection this came from, for photos from the app. */
  det?: string;
}

/** A label change the person made in the app that an admin has not checked yet. Approving the photo confirms it, rejecting the photo discards it. */
export interface UserEdit {
  /** The label_feedback row. */
  id: string;
  type: 'change_label' | 'remove';
  det: string | null;
  from: string | null;
  to: string | null;
}

/** What an AI model suggested for a photo. It never changes a label that someone already made. */
export interface AiSuggestion {
  cls: WasteClass | null;
  box: Box | null;
  confidence: number;
  /** One short sentence from SnapBot on why. */
  reason?: string;
  at: number;
}

/** A photo in the SnapPick photo pool: single items photographed by the admin (several shots each) or scans people shared from the app. */
export interface OwnPhoto {
  /** File name without extension, "p0042" (added by the admin) or "a0042" (from the app). */
  stem: string;
  /** Which item it shows. Shots of one item share a group, and the training run holds out whole groups as test photos. */
  group: number;
  /** When the photo was taken (milliseconds), or null when unknown. */
  takenAt: number | null;
  /** Colours of the item against the floor (see signature), used to suggest which photos show the same item. */
  sig?: number[];
  source: PhotoSource;
  status: PhotoStatus;
  by: LabelledBy | null;
  items: PhotoItem[];
  ai?: AiSuggestion;
  /** The scan a photo from the app came from, so it is added once and can be removed when sharing is withdrawn. */
  ref?: string;
  /** Label changes by the person that still wait for the admin (photos from the app). */
  edits?: UserEdit[];
  /** Items the person removed in the app; the admin can put them back. */
  removed?: PhotoItem[];
}


/** The next photo of the same item is taken within this time (otherwise it is surely another item). */
export const SAME_ITEM_MAX_GAP_MS = 120_000;
/** Colour similarity (0 to 1) from which the next photo is suggested to be the same item. Neighbouring items often look alike, so people correct some. 0.6 gave 54 items for 165 photos of about 55 items; lower merges different items, higher splits one item. */
export const SAME_ITEM_MIN_SIMILARITY = 0.6;

export const SIGNATURE_WIDTH = 48;
export const SIGNATURE_HEIGHT = 64;

/**
 * A colour signature of what is on the floor: from the photo shrunk to 48 x 64 (RGB bytes), take the colour that fills most
 * of it as the floor, keep the pixels that differ from it, and count those in 4 x 4 x 4 colour bins (as shares, 64 numbers).
 */
export function signature(rgb: Uint8Array): number[] {
  const n = Math.floor(rgb.length / 3);
  const median = (channel: number) => {
    const v = new Uint8Array(n);
    for (let i = 0; i < n; i++) v[i] = rgb[i * 3 + channel];
    return v.sort()[Math.floor(n / 2)];
  };
  const bg = [median(0), median(1), median(2)];
  const bins = new Array<number>(64).fill(0);
  let kept = 0;
  const add = (i: number) => { bins[((rgb[i * 3] >> 6) << 4) | ((rgb[i * 3 + 1] >> 6) << 2) | (rgb[i * 3 + 2] >> 6)] += 1; kept += 1; };
  for (let i = 0; i < n; i++) {
    const d = Math.hypot(rgb[i * 3] - bg[0], rgb[i * 3 + 1] - bg[1], rgb[i * 3 + 2] - bg[2]);
    if (d > 45) add(i);
  }
  if (kept < 30) for (let i = 0; i < n; i++) add(i); // an almost empty floor: use the whole photo
  return bins.map((b) => +(b / kept).toFixed(4));
}

/** How much two signatures overlap, 0 to 1. */
export function similarity(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) s += Math.min(a[i], b[i]);
  return s;
}

/** Whether a photo most likely shows the same item as the one taken just before it. */
export function looksLikeSameItem(prev: Pick<OwnPhoto, 'takenAt' | 'sig'> | undefined, next: Pick<OwnPhoto, 'takenAt' | 'sig'>): boolean {
  if (!prev?.sig || !next.sig) return false;
  if (prev.takenAt !== null && next.takenAt !== null && Math.abs(next.takenAt - prev.takenAt) > SAME_ITEM_MAX_GAP_MS) return false;
  return similarity(prev.sig, next.sig) >= SAME_ITEM_MIN_SIMILARITY;
}

export const stemFor = (n: number) => `p${String(n).padStart(4, '0')}`;
/** The name a photo has in the zip that goes to a training run: the group first, because the run keeps a group on one side of the test split. */
export const packName = (group: number, stem: string) => `g${String(group).padStart(3, '0')}_${stem}`;

/** The photos in the order they were taken (unknown times last, in the order added). */
export function inOrder<T extends Pick<OwnPhoto, 'takenAt' | 'stem'>>(photos: T[]): T[] {
  return [...photos].sort((a, b) => (a.takenAt ?? Infinity) - (b.takenAt ?? Infinity) || a.stem.localeCompare(b.stem));
}

/**
 * Says that a photo starts a new item (every photo from there to the end of its old group joins the new one), or that it
 * shows the same item as the photo before it (its whole group joins that photo's group). Returns the changed list.
 */
export function setItemBreak<T extends Pick<OwnPhoto, 'takenAt' | 'stem' | 'group'>>(photos: T[], stem: string, newItem: boolean): T[] {
  const ordered = inOrder(photos);
  const i = ordered.findIndex((p) => p.stem === stem);
  if (i < 0) throw new Error('No such photo.');
  const photo = ordered[i], prev = ordered[i - 1];
  if (newItem) {
    if (prev && prev.group !== photo.group) return photos; // already starts an item
    const fresh = photos.reduce((m, p) => Math.max(m, p.group), 0) + 1;
    // Everything from this photo on, within its old group, moves to the new group.
    const oldGroup = photo.group;
    for (const p of ordered.slice(i)) if (p.group === oldGroup) p.group = fresh;
  } else {
    if (!prev) throw new Error('The first photo cannot be the same item as one before it.');
    if (prev.group === photo.group) return photos;
    const target = prev.group, from = photo.group;
    for (const p of photos) if (p.group === from) p.group = target;
  }
  return photos;
}

/** The smallest side of a box in the photo pool, as a share of the photo. */
export const MIN_BOX_SIDE = 0.02;

export function isBox(v: unknown): v is [number, number, number, number] {
  return Array.isArray(v) && v.length === 4 && v.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1) && v[2] - v[0] >= MIN_BOX_SIDE && v[3] - v[1] >= MIN_BOX_SIDE;
}

/** One YOLO line for the photo's item: class number, then the box centre and size. */
export function yoloLine(cls: WasteClass, box: [number, number, number, number]): string {
  const [x1, y1, x2, y2] = box;
  const f = (n: number) => n.toFixed(6);
  return `${CLASSES.indexOf(cls)} ${f((x1 + x2) / 2)} ${f((y1 + y2) / 2)} ${f(x2 - x1)} ${f(y2 - y1)}`;
}

/** Groups the photos again from their colour signatures, oldest first: a new item starts wherever the next photo does not look like the one before. A person's corrections are replaced. */
export function suggestItems<T extends Pick<OwnPhoto, 'takenAt' | 'stem' | 'group' | 'sig'>>(photos: T[]): T[] {
  let group = 0;
  let prev: T | undefined;
  for (const p of inOrder(photos)) {
    if (!prev || !looksLikeSameItem(prev, p)) group += 1;
    p.group = group;
    prev = p;
  }
  return photos;
}

/** The shots of the same item as a photo. */
export function groupMembers(photos: OwnPhoto[], stem: string): OwnPhoto[] {
  const g = photos.find((p) => p.stem === stem)?.group;
  return g === undefined ? [] : photos.filter((p) => p.group === g);
}

/** The time in a camera file name such as IMG_20261122_135541.jpg (local time), or null when the name has none. */
export function takenAtFromName(name: string): number | null {
  const m = /(20\d{2})(\d{2})(\d{2})[_-]?(\d{2})(\d{2})(\d{2})/.exec(name);
  if (!m) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || s > 59) return null;
  return new Date(y, mo - 1, d, h, mi, s).getTime();
}
