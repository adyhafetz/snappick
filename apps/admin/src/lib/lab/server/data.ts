import fs from 'node:fs';
import path from 'node:path';
import { cocoPhotos, photoRef, type Coco, type CocoPhoto } from '../coco';
import { parseRegistry, type DatasetEntry } from '../datasets';
import { emptyRelabels, parseRelabels, serializeRelabels, withDecision, type DecisionScope, type Relabels } from '../relabels';
import { parseYoloLines, type YoloRow } from '../yolo';

/** Everything lives under the repository's ml/ folder. Datasets in ml/data are ignored by Git: public/<dataset> for each public dataset, my-photos for our own. */
export const ML_DIR = process.env.LAB_ML_DIR
  ? path.resolve(process.env.LAB_ML_DIR)
  : path.resolve(process.cwd(), '..', '..', 'ml');
export const PATHS = {
  registry: path.join(ML_DIR, 'datasets.json'),
  data: path.join(ML_DIR, 'data'),
  /** Every downloaded public dataset has its own folder here. */
  publicSets: path.join(ML_DIR, 'data', 'public'),
  /** Our own dataset: photos we add and photos shared from the app. New photos go in its add-here folder. */
  mine: path.join(ML_DIR, 'data', 'my-photos'),
  relabels: path.join(ML_DIR, 'relabels'),
  pipelines: path.join(ML_DIR, 'pipelines'),
  experiments: path.join(ML_DIR, 'baseline', 'experiments'),
  notebook: path.join(ML_DIR, 'baseline', 'baseline_training.ipynb'),
  labelCheck: path.join(ML_DIR, 'data', 'label_check', 'label_check.csv'),
  models: path.join(ML_DIR, 'data', 'models'),
  runs: path.join(ML_DIR, 'data', 'lab-runs.json'),
  /** Notebooks of the runs that wait for their turn, written when the group starts so every run gets the same data and settings. */
  queue: path.join(ML_DIR, 'data', 'lab-queue'),
};

/** Resolves a path inside root, refusing anything that escapes it (../, absolute paths). */
export function insideRoot(root: string, rel: string): string | null {
  const full = path.resolve(root, rel);
  const relative = path.relative(root, full);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) return null;
  return full;
}

/** Writes a file atomically (temporary file, then rename), creating its folder. */
export function writeAtomic(file: string, data: string | Buffer) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.part', data);
  fs.renameSync(file + '.part', file);
}

// --- The dataset list (ml/datasets.json) --------------------------------------------------------------------------
export function datasets(): DatasetEntry[] {
  if (!fs.existsSync(PATHS.registry)) {
    throw new Error('The training files (ml/datasets.json) are not on this computer. Run the admin app from the computer that holds the SnapPick repository to use the Detector section.');
  }
  return parseRegistry(fs.readFileSync(PATHS.registry, 'utf8'));
}
export function datasetById(id: string): DatasetEntry | null {
  return datasets().find((d) => d.id === id) ?? null;
}
export const datasetDir = (ds: DatasetEntry) => (ds.source.type === 'upload' ? PATHS.mine : path.join(PATHS.publicSets, ds.id));

// --- COCO datasets: annotation files on this computer, photos downloaded when first opened -------------------------
const cache = globalThis as unknown as { __labCoco?: Map<string, { key: string; photos: Map<string, CocoPhoto> }> };

function annotationFiles(ds: DatasetEntry): string[] {
  if (ds.source.type === 'huggingface' && ds.source.annotationFiles?.length) return ds.source.annotationFiles;
  const dir = datasetDir(ds);
  const found: string[] = [];
  const walk = (d: string) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(path.join(d, e.name));
      else if (e.name === '_annotations.coco.json') found.push(path.relative(dir, path.join(d, e.name)).split(path.sep).join('/'));
    }
  };
  walk(dir);
  return found.sort();
}

/** Every photo of a COCO dataset by photo ref, or null when its annotation files are not downloaded yet. */
export function cocoIndex(ds: DatasetEntry): Map<string, CocoPhoto> | null {
  const files = annotationFiles(ds).map((f) => ({ rel: f, full: path.join(datasetDir(ds), f) })).filter((f) => fs.existsSync(f.full));
  if (!files.length) return null;
  const key = files.map((f) => `${f.rel}:${fs.statSync(f.full).mtimeMs}`).join('|') + JSON.stringify(ds);
  cache.__labCoco ??= new Map();
  const hit = cache.__labCoco.get(ds.id);
  if (hit?.key === key) return hit.photos;
  const photos = new Map<string, CocoPhoto>();
  for (const f of files) {
    const folder = path.posix.dirname(f.rel);
    const split = folder === '.' ? 'all' : path.posix.basename(folder);
    const coco = JSON.parse(fs.readFileSync(f.full, 'utf8')) as Coco;
    for (const p of cocoPhotos(ds, split, folder === '.' ? '' : folder, coco)) photos.set(photoRef(p), p);
  }
  cache.__labCoco.set(ds.id, { key, photos });
  return photos;
}

const hfUrl = (ds: DatasetEntry, file: string) =>
  ds.source.type === 'huggingface' ? `https://huggingface.co/datasets/${ds.source.repo}/resolve/${ds.source.revision}/${file}` : null;

async function download(url: string, target: string): Promise<void> {
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`Download failed (${res.status}) for ${url}`);
  writeAtomic(target, Buffer.from(await res.arrayBuffer()));
}

/** Downloads a Hugging Face dataset's annotation files (a few MB). Photos come later, one by one. */
export async function downloadLabels(ds: DatasetEntry): Promise<number> {
  if (ds.source.type !== 'huggingface' || !ds.source.annotationFiles?.length) {
    throw new Error(`${ds.name}: put its files in its folder under data/public (see docs/BASELINE_GUIDE.md).`);
  }
  for (const f of ds.source.annotationFiles) {
    const target = insideRoot(datasetDir(ds), f);
    if (!target) throw new Error(`${ds.name}: annotation file path ${f} leaves the dataset folder.`);
    await download(hfUrl(ds, f)!, target);
  }
  return cocoIndex(ds)?.size ?? 0;
}

/** The photo file on this computer; COCO photos from Hugging Face are downloaded the first time. */
export async function photoFile(ds: DatasetEntry, ref: string): Promise<string | null> {
  if (ds.source.type === 'upload') {
    // Photos made here change all the time (added, removed), so they are looked up by path, never from the cached list.
    const file = insideRoot(datasetDir(ds), ref);
    return file && fs.existsSync(file) ? file : null;
  }
  if (ds.labels === 'yolo') return findYoloImage(ds, ref);
  const photo = cocoIndex(ds)?.get(ref);
  if (!photo) return null;
  const rel = photo.folder ? `${photo.folder}/${photo.image.file_name}` : photo.image.file_name;
  const file = insideRoot(datasetDir(ds), rel);
  if (!file) return null;
  if (!fs.existsSync(file)) {
    const url = hfUrl(ds, rel);
    if (!url) return null;
    await download(url, file);
  }
  return file;
}

// --- YOLO datasets on this computer (only needed to look at "check after training" photos) --------------------
const IMG_SUFFIXES = new Set(['.jpg', '.jpeg', '.png', '.webp', '.bmp']);
const yoloCache = globalThis as unknown as { __labYolo?: Map<string, Map<string, string>> };

function yoloImages(ds: DatasetEntry): Map<string, string> {
  yoloCache.__labYolo ??= new Map();
  let map = yoloCache.__labYolo.get(ds.id);
  if (!map) {
    map = new Map();
    const root = datasetDir(ds);
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const full = path.join(d, e.name);
        if (e.isDirectory()) walk(full);
        else if (IMG_SUFFIXES.has(path.extname(e.name).toLowerCase())) map!.set(path.relative(root, full).split(path.sep).join('/'), full);
      }
    };
    if (fs.existsSync(root)) walk(root);
    yoloCache.__labYolo.set(ds.id, map);
  }
  return map;
}

/** Every photo ref of a YOLO dataset on this computer. */
export const yoloRefs = (ds: DatasetEntry): string[] => [...yoloImages(ds).keys()];

/** By the notebook's ref; falls back to a unique path-suffix match when the folder levels differ. */
export function findYoloImage(ds: DatasetEntry, ref: string): string | null {
  const images = yoloImages(ds);
  const exact = images.get(ref);
  if (exact) return exact;
  const matches = [...images.keys()].filter((k) => k.endsWith('/' + ref) || ref.endsWith('/' + k));
  return matches.length === 1 ? images.get(matches[0])! : null;
}

export function yoloLabels(ds: DatasetEntry, ref: string): YoloRow[] | null {
  const img = findYoloImage(ds, ref);
  if (!img) return null;
  const same = img.replace(/\.[^.\\/]+$/, '.txt');
  const parts = img.split(path.sep);
  const i = parts.lastIndexOf('images');
  const alt = i >= 0 ? [...parts.slice(0, i), 'labels', ...parts.slice(i + 1)].join(path.sep).replace(/\.[^.\\/]+$/, '.txt') : null;
  const lbl = fs.existsSync(same) ? same : alt && fs.existsSync(alt) ? alt : null;
  return lbl ? parseYoloLines(fs.readFileSync(lbl, 'utf8')) : [];
}

export function resetCaches() {
  cache.__labCoco = undefined;
  yoloCache.__labYolo = undefined;
}

// --- Decisions (ml/relabels/<dataset id>.json, committed to Git) ---------------------------------------------
function relabelPath(id: string): string {
  if (!datasetById(id)) throw new Error(`Unknown dataset: ${id}`);
  return path.join(PATHS.relabels, `${id}.json`);
}

export function readRelabels(id: string): Relabels {
  const p = relabelPath(id);
  return fs.existsSync(p) ? parseRelabels(fs.readFileSync(p, 'utf8'), `ml/relabels/${id}.json`) : emptyRelabels();
}

let writing: Promise<unknown> = Promise.resolve();

/** Records one decision (null removes it). Writes are queued and atomic. */
export function saveDecision(id: string, scope: DecisionScope, ref: string, value: string | null): Promise<Relabels> {
  const run = writing.then(() => {
    const next = withDecision(readRelabels(id), scope, ref, value);
    writeAtomic(relabelPath(id), serializeRelabels(next));
    return next;
  });
  writing = run.catch(() => undefined);
  return run;
}

/** Records several decisions in one write: all of them or, when one is not valid, none. */
export function saveDecisions(id: string, changes: { scope: DecisionScope; ref: string; value: string | null }[]): Promise<Relabels> {
  const run = writing.then(() => {
    let next = readRelabels(id);
    for (const c of changes) next = withDecision(next, c.scope, c.ref, c.value);
    writeAtomic(relabelPath(id), serializeRelabels(next));
    return next;
  });
  writing = run.catch(() => undefined);
  return run;
}
