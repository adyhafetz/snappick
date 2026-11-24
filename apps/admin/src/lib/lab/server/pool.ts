import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { CLASSES, isWasteClass, type WasteClass } from '../classes';
import {
  groupMembers, inOrder, isBox, looksLikeSameItem, setItemBreak, SIGNATURE_HEIGHT, SIGNATURE_WIDTH, signature, stemFor, suggestItems, takenAtFromName, yoloLine,
  type AiSuggestion, type Box, type LabelledBy, type OwnPhoto, type PhotoItem, type PhotoSource, type PhotoStatus, type UserEdit,
} from '../own-photos';
import { datasetDir, PATHS, writeAtomic } from './data';

/**
 * The SnapPick photo pool: one dataset (ml/datasets.json, id "snappick-photos") that holds the photos the admin adds and the
 * photos people share from the app. Every photo starts in the inbox (Review) and reaches training only once it is approved.
 */
export const POOL_ID = 'snappick-photos';

/** The longest side of a stored photo. The model sees 384 px, so this leaves room to crop and augment. */
const MAX_SIDE = 1024;

const poolDir = () => PATHS.mine;
const indexFile = () => path.join(poolDir(), 'photos.json');
export const imageFile = (stem: string) => path.join(poolDir(), 'images', `${stem}.jpg`);
const labelFile = (stem: string) => path.join(poolDir(), 'labels', `${stem}.txt`);

export function readPool(): OwnPhoto[] {
  if (!fs.existsSync(indexFile())) return [];
  try {
    const data = JSON.parse(fs.readFileSync(indexFile(), 'utf8')) as { photos?: OwnPhoto[] };
    return (data.photos ?? []).filter((p) => typeof p.stem === 'string' && Array.isArray(p.items) && fs.existsSync(imageFile(p.stem)));
  } catch {
    return [];
  }
}

/** Saves the index and the YOLO label file of every photo that has items and was not rejected. */
function writePool(photos: OwnPhoto[]) {
  writeAtomic(indexFile(), JSON.stringify({ format: 2, photos }, null, 1) + '\n');
  fs.mkdirSync(path.dirname(labelFile('x')), { recursive: true });
  for (const p of photos) {
    if (p.items.length && p.status !== 'rejected') writeAtomic(labelFile(p.stem), p.items.map((i) => yoloLine(i.cls, i.box)).join('\n') + '\n');
    else fs.rmSync(labelFile(p.stem), { force: true });
  }
}

const nextNumber = (photos: OwnPhoto[]) => photos.reduce((m, p) => Math.max(m, Number(p.stem.slice(1)) || 0), 0) + 1;
/** Groups of the admin's own photos count up from 1; groups of photos from the app count up from 1,000,000, so the two never meet. */
const APP_GROUP_BASE = 1_000_000;
const nextGroup = (photos: OwnPhoto[], source: PhotoSource) => photos.filter((p) => p.source === source).reduce((m, p) => Math.max(m, p.group), source === 'app' ? APP_GROUP_BASE : 0) + 1;

/**
 * Adds one photo of the admin's own: turned upright, shrunk to 1024 px, location and camera data removed (the image is
 * re-encoded). It joins the item of the photo taken just before it when the two look alike (and were taken close together);
 * otherwise it starts a new item. Photos must be added oldest first for this to work, which the import does.
 */
export async function importOwnPhoto(bytes: Buffer, takenAt: number | null): Promise<OwnPhoto> {
  const upright = sharp(bytes).rotate();
  // A broken or unsupported file throws here and nothing is saved. All the slow image work is done first, and the pool is
  // then read, changed and written in one go with no await between, so simultaneous imports cannot lose each other's photo or share a stem.
  const small = await upright.clone().resize(SIGNATURE_WIDTH, SIGNATURE_HEIGHT, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  const jpeg = await upright.resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  const photos = readPool();
  const stem = stemFor(nextNumber(photos));
  fs.mkdirSync(path.dirname(imageFile(stem)), { recursive: true });
  writeAtomic(imageFile(stem), jpeg);
  const sig = signature(new Uint8Array(small));
  const own = inOrder(photos.filter((p) => p.source === 'own'));
  const prev = takenAt === null ? own[own.length - 1] : own.filter((p) => p.takenAt !== null && p.takenAt <= takenAt).pop();
  const same = looksLikeSameItem(prev, { takenAt, sig });
  const group = same && prev ? prev.group : nextGroup(photos, 'own');
  const photo: OwnPhoto = { stem, group, takenAt, sig, source: 'own', status: 'new', by: null, items: [] };
  writePool([...photos, photo]);
  return photo;
}

/** Adds a photo shared from the app. The image is already cut to the centre square; the items are what the app (and the user's checked edits) say. */
export function addAppPhoto(image: Buffer, items: PhotoItem[], ref: string, takenAt: number | null, edits: UserEdit[] = [], removed: PhotoItem[] = []): OwnPhoto {
  const photos = readPool();
  const existing = photos.find((p) => p.ref === ref);
  if (existing) return existing;
  const stem = `a${String(nextNumber(photos)).padStart(4, '0')}`;
  fs.mkdirSync(path.dirname(imageFile(stem)), { recursive: true });
  fs.writeFileSync(imageFile(stem), image);
  // Every shared scan is its own item: shots of one thing by different people cannot be matched, and each must be held out whole.
  const photo: OwnPhoto = { stem, group: nextGroup(photos, 'app'), takenAt, source: 'app', status: items.length ? 'labelled' : 'new', by: items.length ? 'app' : null, items, ref, ...(edits.length ? { edits } : {}), ...(removed.length ? { removed } : {}) };
  writePool([...photos, photo]);
  return photo;
}

const removedFile = () => path.join(poolDir(), '_removed.json');
/** Scans of photos the admin deleted, so the next sync does not bring them back. Forgotten once the person stops sharing the scan. */
function readRemoved(): string[] {
  try {
    const list = (JSON.parse(fs.readFileSync(removedFile(), 'utf8')) as { scans?: unknown }).scans;
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
function writeRemoved(scans: string[]) {
  writeAtomic(removedFile(), JSON.stringify({ scans: [...new Set(scans)] }, null, 1) + '\n');
}

/** Scans a sync must not add: the ones already in the pool and the ones the admin deleted. */
export const appRefs = (): Set<string> => new Set([...readPool().filter((p) => p.ref).map((p) => p.ref as string), ...readRemoved()]);

/** Removes photos from the app whose scan is no longer shared (the person turned sharing off). Returns how many. */
export function dropWithdrawn(stillShared: Set<string>): number {
  const photos = readPool();
  const gone = photos.filter((p) => p.source === 'app' && p.ref && !stillShared.has(p.ref));
  for (const p of gone) fs.rmSync(imageFile(p.stem), { force: true });
  if (gone.length) writePool(photos.filter((p) => !gone.includes(p)));
  const removed = readRemoved();
  const keep = removed.filter((r) => stillShared.has(r));
  if (keep.length !== removed.length) writeRemoved(keep);
  return gone.length;
}

export interface Change {
  cls?: unknown;
  box?: unknown;
  items?: unknown;
  status?: unknown;
  newItem?: unknown;
  /** Index in the photo's removed items: put that item back. */
  putBack?: unknown;
}

const STATUSES: PhotoStatus[] = ['new', 'labelled', 'approved', 'rejected'];

function checkItems(input: unknown): PhotoItem[] {
  if (!Array.isArray(input)) throw new Error('Items must be a list.');
  return input.map((i) => {
    const it = i as { cls?: unknown; box?: unknown };
    if (!isWasteClass(it.cls)) throw new Error(`Unknown class. Use one of: ${CLASSES.join(', ')}.`);
    if (!isBox(it.box)) throw new Error('The box must be four numbers from 0 to 1 and at least 2% wide and tall.');
    return { cls: it.cls, box: it.box, ...(typeof (it as { det?: unknown }).det === 'string' ? { det: (it as { det: string }).det } : {}) };
  });
}

/**
 * Saves what was chosen for one photo: its class and box (or all its items), a new status, and whether it shows a new item or
 * the same item as the photo before it. With wholeGroup the class goes to every other shot of the item that already has a box.
 * A photo that is changed by hand becomes "labelled" again unless the same call approves or rejects it.
 */
export function saveLabel(stem: string, change: Change, wholeGroup: boolean, by: LabelledBy = 'me'): OwnPhoto[] {
  const photos = readPool();
  const photo = photos.find((p) => p.stem === stem);
  if (!photo) throw new Error('No such photo.');
  if (change.status !== undefined && !STATUSES.includes(change.status as PhotoStatus)) throw new Error('Unknown status.');
  if (change.cls !== undefined && !isWasteClass(change.cls)) throw new Error(`Unknown class. Use one of: ${CLASSES.join(', ')}.`);
  if (change.box !== undefined && !isBox(change.box)) throw new Error('The box must be four numbers from 0 to 1 and at least 2% wide and tall.');
  if (typeof change.newItem === 'boolean') {
    if (photo.source !== 'own') throw new Error('Photos from the app are always their own item.');
    setItemBreak(photos.filter((p) => p.source === 'own'), stem, change.newItem);
  }

  let edited = false;
  if (typeof change.putBack === 'number') {
    const back = photo.removed?.[change.putBack];
    if (!back) throw new Error('No such removed item.');
    photo.items = [...photo.items, back];
    photo.removed = photo.removed!.filter((_, i) => i !== change.putBack);
    edited = true;
  } else if (change.items !== undefined) {
    photo.items = checkItems(change.items);
    edited = true;
  } else if (change.cls !== undefined || change.box !== undefined) {
    const cls = (change.cls as WasteClass | undefined) ?? photo.items[0]?.cls;
    const box = (change.box as Box | undefined) ?? photo.items[0]?.box;
    if (!cls || !box) throw new Error('Pick a class and draw a box around the item.');
    photo.items = [{ cls, box }, ...photo.items.slice(1)];
    edited = true;
  }
  if (edited) {
    photo.by = by;
    if (photo.status !== 'rejected') photo.status = photo.items.length ? 'labelled' : 'new';
    if (wholeGroup && change.cls !== undefined) {
      for (const m of groupMembers(photos, stem)) {
        if (m !== photo && m.status !== 'approved' && m.status !== 'rejected' && m.items.length === 1) { m.items[0].cls = change.cls as WasteClass; m.by = by; }
      }
    }
  }
  if (change.status !== undefined) {
    const status = change.status as PhotoStatus;
    if (status === 'approved' && !photo.items.length) throw new Error('Label the photo (class and box) before approving it.');
    photo.status = status === 'new' && photo.items.length ? 'labelled' : status;
  }
  writePool(photos);
  return photos;
}

/** Forgets a photo's waiting label changes and removed items once they were confirmed or discarded in the database. */
export function clearEdits(stem: string) {
  const photos = readPool();
  const p = photos.find((x) => x.stem === stem);
  if (!p) return;
  delete p.edits;
  delete p.removed;
  writePool(photos);
}

/** Approves every photo that has a label and is waiting (optionally only those from one source or labelled by one person or model). Returns the changed list and how many. */
export function approveWaiting(filter: { source?: PhotoSource; by?: LabelledBy } = {}): { photos: OwnPhoto[]; approved: number; changed: string[] } {
  const photos = readPool();
  let approved = 0;
  const changed: string[] = [];
  for (const p of photos) {
    if (p.status !== 'labelled' || !p.items.length) continue;
    if (filter.source && p.source !== filter.source) continue;
    if (filter.by && p.by !== filter.by) continue;
    p.status = 'approved';
    approved += 1;
    changed.push(p.stem);
  }
  if (approved) writePool(photos);
  return { photos, approved, changed };
}

/**
 * Stores what an AI model suggested. A photo with no label yet takes the suggestion as its label (status "labelled", by "ai")
 * when it has a class and a box; a photo someone already labelled only keeps the suggestion beside it.
 */
export function applyAi(stem: string, suggestion: AiSuggestion): OwnPhoto {
  const photos = readPool();
  const photo = photos.find((p) => p.stem === stem);
  if (!photo) throw new Error('No such photo.');
  photo.ai = suggestion;
  if (!photo.items.length && suggestion.cls && suggestion.box) {
    photo.items = [{ cls: suggestion.cls, box: suggestion.box }];
    photo.by = 'ai';
    if (photo.status !== 'rejected') photo.status = 'labelled';
  }
  writePool(photos);
  return photo;
}

/** Groups the admin's own photos into items again from their colours (the person's own corrections are replaced). */
export function suggestOwnItems(): OwnPhoto[] {
  const photos = readPool();
  const own = photos.filter((p) => p.source === 'own');
  suggestItems(own);
  writePool(photos);
  return photos;
}

export function deletePhoto(stem: string): OwnPhoto[] {
  const photos = readPool();
  if (!photos.some((p) => p.stem === stem)) throw new Error('No such photo.');
  const ref = photos.find((p) => p.stem === stem)?.ref;
  if (ref) writeRemoved([...readRemoved(), ref]);
  fs.rmSync(imageFile(stem), { force: true });
  const rest = photos.filter((p) => p.stem !== stem);
  writePool(rest);
  return rest;
}

export interface PoolCounts {
  total: number;
  byStatus: Record<PhotoStatus, number>;
  bySource: Record<PhotoSource, number>;
  /** Items per class in the photos that are approved. */
  boxes: Record<WasteClass, number>;
}

export function poolCounts(photos: OwnPhoto[] = readPool()): PoolCounts {
  const byStatus: Record<PhotoStatus, number> = { new: 0, labelled: 0, approved: 0, rejected: 0 };
  const bySource: Record<PhotoSource, number> = { own: 0, app: 0 };
  const boxes = Object.fromEntries(CLASSES.map((c) => [c, 0])) as Record<WasteClass, number>;
  for (const p of photos) {
    byStatus[p.status] += 1;
    bySource[p.source] += 1;
    if (p.status === 'approved') for (const i of p.items) boxes[i.cls] += 1;
  }
  return { total: photos.length, byStatus, bySource, boxes };
}

const PHOTO_FILE = /\.(jpe?g|png|webp)$/i;

/** Where the admin drops photos to add: ml/data/my-photos/add-here. Imported photos move to "added" beside it. */
export const dropDir = () => path.join(poolDir(), 'add-here');
const addedDir = () => path.join(poolDir(), 'added');

/** The drop folder and how many photos wait in it. */
export function dropInfo(): { folder: string; waiting: number } {
  fs.mkdirSync(dropDir(), { recursive: true });
  return { folder: dropDir(), waiting: fs.readdirSync(dropDir()).filter((n) => PHOTO_FILE.test(n)).length };
}

/**
 * Adds every photo in a folder (the drop folder, or for example the phone's camera folder copied to this computer). The
 * capture time comes from the file name, or else from the file's date. With moveTo, each photo that was added is moved there.
 */
export async function importOwnFolder(folder: string, moveTo?: string): Promise<{ added: number; failed: string[]; notMoved?: string[] }> {
  if (!path.isAbsolute(folder) || !fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) throw new Error('Give the full path of a folder on this computer, for example C:\\Users\\you\\Pictures\\my-photos.');
  const names = fs.readdirSync(folder).filter((n) => PHOTO_FILE.test(n)).sort();
  if (!names.length) throw new Error('No .jpg, .png or .webp photos in that folder.');
  const items = names.map((n) => ({ n, t: takenAtFromName(n) ?? Math.round(fs.statSync(path.join(folder, n)).mtimeMs) })).sort((a, b) => a.t - b.t);
  let added = 0;
  const failed: string[] = [];
  const notMoved: string[] = [];
  if (moveTo) fs.mkdirSync(moveTo, { recursive: true });
  for (const { n, t } of items) {
    try {
      await importOwnPhoto(fs.readFileSync(path.join(folder, n)), t);
      added += 1;
    } catch {
      failed.push(n);
      continue;
    }
    // The photo is in the pool now: a move that fails must not count it as failed (it would be added again next time).
    if (moveTo) {
      const from = path.join(folder, n);
      const to = path.join(moveTo, fs.existsSync(path.join(moveTo, n)) ? `${Date.now()}-${n}` : n);
      try {
        try { fs.renameSync(from, to); } catch { fs.copyFileSync(from, to); fs.rmSync(from); }
      } catch {
        notMoved.push(n);
      }
    }
  }
  return { added, failed, ...(notMoved.length ? { notMoved } : {}) };
}

/** Adds the photos in the drop folder. */
export const importDropFolder = () => { dropInfo(); return importOwnFolder(dropDir(), addedDir()); };

export { datasetDir };
