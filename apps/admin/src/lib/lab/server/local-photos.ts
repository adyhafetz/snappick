import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { CLASSES, isWasteClass, type WasteClass } from '../classes';
import type { DatasetEntry } from '../datasets';
import { groupMembers, inOrder, isBox, looksLikeSameItem, setItemBreak, SIGNATURE_HEIGHT, SIGNATURE_WIDTH, signature, stemFor, suggestItems, takenAtFromName, yoloLine, type OwnPhoto } from '../own-photos';
import { parseYoloLines } from '../yolo';
import { datasetDir, PATHS, writeAtomic } from './data';

/** Datasets of photos made on this computer: their ids in ml/datasets.json. */
export const OWN_ID = 'own-malaysia';
export const COMMUNITY_ID = 'community-photos';

/** The longest side of a stored photo. The model sees 384 px, so this leaves room to crop and augment. */
const MAX_SIDE = 1024;

const ownDir = () => path.join(PATHS.data, OWN_ID);
const indexFile = () => path.join(ownDir(), 'photos.json');
const imageFile = (stem: string) => path.join(ownDir(), 'images', `${stem}.jpg`);
const labelFile = (stem: string) => path.join(ownDir(), 'labels', `${stem}.txt`);

export function readOwn(): OwnPhoto[] {
  if (!fs.existsSync(indexFile())) return [];
  try {
    const data = JSON.parse(fs.readFileSync(indexFile(), 'utf8')) as { photos?: OwnPhoto[] };
    return (data.photos ?? []).filter((p) => typeof p.stem === 'string' && fs.existsSync(imageFile(p.stem)));
  } catch {
    return [];
  }
}

function writeOwn(photos: OwnPhoto[]) {
  writeAtomic(indexFile(), JSON.stringify({ format: 1, photos }, null, 1) + '\n');
}

/**
 * Adds one photo: turned upright, shrunk to 1024 px, location and camera data removed (the image is re-encoded). It joins
 * the item of the photo taken just before it when the two look alike (and were taken close together); otherwise it starts a new item.
 * Photos must be added oldest first for this to work, which the import does.
 */
export async function importOwnPhoto(bytes: Buffer, takenAt: number | null): Promise<OwnPhoto> {
  const photos = readOwn();
  const n = photos.reduce((m, p) => Math.max(m, Number(p.stem.slice(1)) || 0), 0) + 1;
  const stem = stemFor(n);
  fs.mkdirSync(path.dirname(imageFile(stem)), { recursive: true });
  const upright = sharp(bytes).rotate();
  // A broken or unsupported file throws here and nothing is saved.
  const small = await upright.clone().resize(SIGNATURE_WIDTH, SIGNATURE_HEIGHT, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  await upright.resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toFile(imageFile(stem) + '.part');
  fs.renameSync(imageFile(stem) + '.part', imageFile(stem));
  const sig = signature(new Uint8Array(small));
  const ordered = inOrder(photos);
  const prev = takenAt === null ? ordered[ordered.length - 1] : ordered.filter((p) => p.takenAt !== null && p.takenAt <= takenAt).pop();
  const same = looksLikeSameItem(prev, { takenAt, sig });
  const group = same && prev ? prev.group : photos.reduce((m, p) => Math.max(m, p.group), 0) + 1;
  const photo: OwnPhoto = { stem, group, takenAt, sig, cls: same ? prev?.cls ?? null : null, box: null };
  writeOwn([...photos, photo]);
  return photo;
}

/**
 * Saves what was chosen for one photo: its class and box, leaving it out of training, and whether it shows a new item or the
 * same item as the photo before it. With wholeGroup the class goes to every shot of the item. A photo with a class and a box
 * gets its YOLO label file.
 */
export function saveOwnLabel(stem: string, change: { cls?: unknown; box?: unknown; skipped?: unknown; newItem?: unknown }, wholeGroup: boolean): OwnPhoto[] {
  const photos = readOwn();
  const photo = photos.find((p) => p.stem === stem);
  if (!photo) throw new Error('No such photo.');
  if (change.cls !== undefined && change.cls !== null && !isWasteClass(change.cls)) throw new Error(`Unknown class. Use one of: ${CLASSES.join(', ')}.`);
  if (change.box !== undefined && change.box !== null && !isBox(change.box)) throw new Error('The box must be four numbers from 0 to 1 and at least 2% wide and tall.');
  if (typeof change.newItem === 'boolean') setItemBreak(photos, stem, change.newItem);
  const targets = wholeGroup && change.cls !== undefined ? groupMembers(photos, stem) : [photo];
  for (const p of targets) {
    if (change.cls !== undefined) p.cls = change.cls as WasteClass | null;
    if (p === photo && change.box !== undefined) p.box = change.box as OwnPhoto['box'];
    if (p === photo && typeof change.skipped === 'boolean') p.skipped = change.skipped || undefined;
  }
  for (const p of photos) {
    if (p.cls && p.box && !p.skipped) writeAtomic(labelFile(p.stem), yoloLine(p.cls, p.box) + '\n');
    else fs.rmSync(labelFile(p.stem), { force: true });
  }
  writeOwn(photos);
  return photos;
}

/** Groups all photos into items again from their colours (the person's own corrections are replaced). */
export function suggestOwnItems(): OwnPhoto[] {
  const photos = suggestItems(readOwn());
  writeOwn(photos);
  return photos;
}

export function deleteOwn(stem: string): OwnPhoto[] {
  const photos = readOwn();
  if (!photos.some((p) => p.stem === stem)) throw new Error('No such photo.');
  fs.rmSync(imageFile(stem), { force: true });
  fs.rmSync(labelFile(stem), { force: true });
  const rest = photos.filter((p) => p.stem !== stem);
  writeOwn(rest);
  return rest;
}

/** Photos and boxes of a dataset made on this computer, counted from its folder. */
export function localCounts(ds: DatasetEntry): { labelled: number; unlabelled: number; boxes: Record<WasteClass, number> } {
  const boxes = Object.fromEntries(CLASSES.map((c) => [c, 0])) as Record<WasteClass, number>;
  const dir = datasetDir(ds);
  const images = path.join(dir, 'images');
  let labelled = 0, unlabelled = 0;
  if (fs.existsSync(images)) {
    for (const f of fs.readdirSync(images).filter((n) => /\.(jpe?g|png|webp)$/i.test(n))) {
      const lbl = path.join(dir, 'labels', f.replace(/\.[^.]+$/, '.txt'));
      const rows = fs.existsSync(lbl) ? parseYoloLines(fs.readFileSync(lbl, 'utf8')) : [];
      if (!rows.length) { unlabelled += 1; continue; }
      labelled += 1;
      for (const r of rows) {
        const cls = ds.classIds?.[r.cls];
        if (cls) boxes[cls as WasteClass] += 1;
      }
    }
  }
  return { labelled, unlabelled, boxes };
}

/** Adds every photo in a folder on this computer (for example the phone's camera folder copied here). The capture time comes from the file name, or else from the file's date. */
export async function importOwnFolder(folder: string): Promise<{ added: number; failed: string[] }> {
  if (!path.isAbsolute(folder) || !fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) throw new Error('Give the full path of a folder on this computer, for example C:\\Users\\you\\Pictures\\my-photos.');
  const names = fs.readdirSync(folder).filter((n) => /\.(jpe?g|png|webp)$/i.test(n)).sort();
  if (!names.length) throw new Error('That folder has no .jpg, .png or .webp photos.');
  const items = names.map((n) => ({ n, t: takenAtFromName(n) ?? Math.round(fs.statSync(path.join(folder, n)).mtimeMs) })).sort((a, b) => a.t - b.t);
  let added = 0;
  const failed: string[] = [];
  for (const { n, t } of items) {
    try {
      await importOwnPhoto(fs.readFileSync(path.join(folder, n)), t);
      added += 1;
    } catch {
      failed.push(n);
    }
  }
  return { added, failed };
}
