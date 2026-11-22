import { isWasteClass } from './classes';

/** One entry of ml/datasets.json. The baseline notebook reads the same entries. */
export interface DatasetEntry {
  id: string;
  name: string;
  about: string;
  source:
    | { type: 'kaggle'; dataset: string }
    | { type: 'huggingface'; repo: string; revision: string; annotationFiles?: string[] }
    /** Photos made on this computer (ml/data/my-photos: images and labels): your own photos and photos from the app. They reach a training run through a private download link. */
    | { type: 'upload'; /** Filled in when a run starts: a private, time-limited download link for the zip of the photos. */ url?: string };
  /** "yolo": one .txt label per photo; "coco": annotation files with every photo's boxes. */
  labels: 'yolo' | 'coco';
  /** YOLO: class id -> SnapPick class (null = ignore). */
  classIds?: (string | null)[];
  /** Counts from the dataset's listing, used when its labels are not on this computer. */
  listed?: { photos: number; boxes: Record<string, number> };
  /** COCO: dataset class -> SnapPick class. */
  classMap?: Record<string, string>;
  /** COCO: dataset classes that need your decision, box by box. */
  ask?: Record<string, { question: string; suggest: string }>;
  /** COCO: photos showing any of these are always left out. */
  skipPhotosWith?: string[];
  /** COCO: photos stored sideways compared with their labels (width and height swapped) are turned this way;
   * without it they are left out. Check a few by eye before setting it. */
  sidewaysPhotos?: 'turn-clockwise' | 'turn-anticlockwise';
  /** "centre-crop": like the phone, the model sees only the centre square. */
  prepare?: 'as-is' | 'centre-crop';
  /** random: share of photos held out; folders: whole folders held out; groups: with random, hold out whole groups of photos (the part of the file name before the first underscore), so shots of the same object never sit on both sides. */
  test: { random?: number; seed?: number; folders?: string[]; groups?: boolean };
  credit?: string;
}

const ID = /^[a-z0-9][a-z0-9-]{0,60}$/;

/** Reads ml/datasets.json and checks every entry, so a typo shows up here instead of hours into a Kaggle run. */
export function parseRegistry(text: string): DatasetEntry[] {
  let data: { format?: number; datasets?: DatasetEntry[] };
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('ml/datasets.json is not valid JSON.');
  }
  if (data.format !== 1 || !Array.isArray(data.datasets)) throw new Error('ml/datasets.json: expected { "format": 1, "datasets": [...] }.');
  const seen = new Set<string>();
  for (const ds of data.datasets) {
    const where = `ml/datasets.json, dataset "${ds?.id ?? '?'}"`;
    if (!ds || typeof ds.id !== 'string' || !ID.test(ds.id)) throw new Error(`${where}: id must be lowercase letters, digits and dashes.`);
    if (seen.has(ds.id)) throw new Error(`${where}: the id is used twice.`);
    seen.add(ds.id);
    if (!ds.name) throw new Error(`${where}: name is missing.`);
    if (ds.labels !== 'yolo' && ds.labels !== 'coco') throw new Error(`${where}: labels must be "yolo" or "coco".`);
    if (ds.source?.type !== 'kaggle' && ds.source?.type !== 'huggingface' && ds.source?.type !== 'upload') throw new Error(`${where}: source.type must be "kaggle", "huggingface" or "upload".`);
    if (ds.source.type === 'upload' && ds.labels !== 'yolo') throw new Error(`${where}: photos made on this computer use YOLO labels.`);
    if (ds.test?.groups && ds.labels !== 'yolo') throw new Error(`${where}: test.groups only applies to YOLO labels.`);
    if (!ds.test || (!ds.test.folders?.length && !(ds.test.random && ds.test.random > 0 && ds.test.random < 1))) {
      throw new Error(`${where}: test needs "folders" or a "random" share between 0 and 1.`);
    }
    if (ds.labels === 'yolo') {
      if (!Array.isArray(ds.classIds) || !ds.classIds.length) throw new Error(`${where}: classIds is needed for YOLO labels.`);
      for (const c of ds.classIds) if (c !== null && !isWasteClass(c)) throw new Error(`${where}: classIds has an unknown class "${c}".`);
    } else {
      for (const [k, c] of Object.entries(ds.classMap ?? {})) if (!isWasteClass(c)) throw new Error(`${where}: classMap.${k} is not a SnapPick class.`);
      for (const [k, a] of Object.entries(ds.ask ?? {})) if (!isWasteClass(a.suggest)) throw new Error(`${where}: ask.${k}.suggest is not a SnapPick class.`);
    }
    if (ds.sidewaysPhotos !== undefined) {
      if (ds.labels !== 'coco') throw new Error(`${where}: sidewaysPhotos only applies to COCO labels.`);
      if (ds.sidewaysPhotos !== 'turn-clockwise' && ds.sidewaysPhotos !== 'turn-anticlockwise') {
        throw new Error(`${where}: sidewaysPhotos must be "turn-clockwise" or "turn-anticlockwise".`);
      }
    }
  }
  return data.datasets;
}
