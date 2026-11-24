import fs from 'node:fs';
import { CLASSES, type WasteClass } from '../classes';
import { askItems, cocoReadiness } from '../coco';
import type { DatasetEntry } from '../datasets';
import { labelCheckItems, parseLabelCheck, type LabelCheckRow } from '../labelcheck';
import { askQueueId, CHECKS, decisionFor, draftKey, type CheckName, type Decision, type ReviewItem } from '../review';
import { cocoIndex, datasetById, datasets, PATHS, readRelabels, yoloLabels } from './data';
import { readDrafts } from './drafts';
import { poolCounts } from './pool';

export interface DatasetStatus {
  id: string;
  name: string;
  about: string;
  credit: string | null;
  source: string;
  /** The SnapPick photo pool (photos made here and shared from the app) rather than a public dataset. */
  local: boolean;
  /** False when this dataset needs files on this computer that are not there yet. */
  available: boolean;
  /** How to get it, when not available. */
  getIt: 'download-labels' | 'manual' | null;
  ready: number;
  waitingPhotos: number;
  waitingBoxes: number;
  boxes: Record<WasteClass, number>;
  /** "listed": counts from ml/datasets.json (labels used as they are); "counted": from the files here. */
  counts: 'listed' | 'counted';
}

const zero = () => Object.fromEntries(CLASSES.map((c) => [c, 0])) as Record<WasteClass, number>;

export function datasetStatus(ds: DatasetEntry): DatasetStatus {
  const base = {
    id: ds.id, name: ds.name, about: ds.about, credit: ds.credit ?? null, local: ds.source.type === 'upload',
    source: ds.source.type === 'kaggle' ? `Kaggle: ${ds.source.dataset}` : ds.source.type === 'huggingface' ? `Hugging Face: ${ds.source.repo}` : 'Made on this computer',
  };
  const rel = readRelabels(ds.id);
  if (ds.source.type === 'upload') {
    // The SnapPick photo pool: only approved photos count as ready; the rest wait in Review.
    const c = poolCounts();
    return { ...base, available: c.byStatus.approved > 0, getIt: null, ready: c.byStatus.approved, waitingPhotos: c.byStatus.new + c.byStatus.labelled, waitingBoxes: 0, boxes: c.boxes, counts: 'counted' };
  }
  if (ds.labels === 'yolo') {
    // Labels are used as they are, so the dataset's own counts are enough; nothing to download for the lab.
    const dropped = Object.values(rel.photos).filter((v) => v === 'drop').length;
    const boxes = zero();
    for (const c of CLASSES) boxes[c] = ds.listed?.boxes?.[c] ?? 0;
    return { ...base, available: true, getIt: null, ready: Math.max(0, (ds.listed?.photos ?? 0) - dropped), waitingPhotos: 0, waitingBoxes: 0, boxes, counts: 'listed' };
  }
  const photos = cocoIndex(ds);
  if (!photos) {
    const canDownload = ds.source.type === 'huggingface' && !!ds.source.annotationFiles?.length;
    return { ...base, available: false, getIt: canDownload ? 'download-labels' : 'manual', ready: 0, waitingPhotos: 0, waitingBoxes: 0, boxes: zero(), counts: 'counted' };
  }
  const r = cocoReadiness(ds, [...photos.values()], rel);
  return { ...base, available: true, getIt: null, ready: r.ready, waitingPhotos: r.waitingPhotos, waitingBoxes: r.waitingBoxes, boxes: r.boxes, counts: 'counted' };
}

const cache = globalThis as unknown as { __labCheck?: { mtime: number; rows: LabelCheckRow[] } };

export function labelCheckRows(): LabelCheckRow[] | null {
  if (!fs.existsSync(PATHS.labelCheck)) return null;
  const mtime = fs.statSync(PATHS.labelCheck).mtimeMs;
  if (cache.__labCheck?.mtime !== mtime) cache.__labCheck = { mtime, rows: parseLabelCheck(fs.readFileSync(PATHS.labelCheck, 'utf8')) };
  return cache.__labCheck.rows;
}

export interface QueueSummary {
  id: string;
  group: 'ask' | 'check';
  dataset: string | null;
  title: string;
  question: string;
  total: number;
  decided: number;
}

function withDecisions(items: ReviewItem[]) {
  const store: Record<string, ReturnType<typeof readRelabels>> = {};
  for (const id of new Set(items.map((i) => i.source))) store[id] = readRelabels(id);
  return Object.fromEntries(items.map((i) => [i.id, decisionFor(i, store)])) as Record<string, Decision | null>;
}

/** Items of one queue with their decisions. */
export function queue(id: string): { items: ReviewItem[]; decisions: Record<string, Decision | null>; missing: number; title: string; question: string } {
  const [group, a, b] = id.split('/');
  if (group === 'ask') {
    const ds = datasetById(a);
    const ask = ds?.ask?.[b];
    const photos = ds ? cocoIndex(ds) : null;
    if (!ds || !ask) throw new Error('Unknown list.');
    if (!photos) throw new Error(`${ds.name} is not downloaded yet. Get it on the Data page.`);
    const items = askItems(ds, [...photos.values()], b, id);
    return { items, decisions: withDecisions(items), missing: 0, title: `${ds.name}: ${ask.question}`, question: ask.question };
  }
  if (group === 'check' && Object.hasOwn(CHECKS, a)) {
    const rows = labelCheckRows();
    if (!rows) throw new Error('No check yet: it arrives with your first training run.');
    const { items, missing } = labelCheckItems(rows, a as CheckName, {
      dataset: datasetById,
      yolo: (dsId, ref) => { const ds = datasetById(dsId); return ds ? yoloLabels(ds, ref) : null; },
      coco: (dsId, ref) => { const ds = datasetById(dsId); return ds ? cocoIndex(ds)?.get(ref) ?? null : null; },
      relabels: (dsId) => readRelabels(dsId),
    });
    // AI drafts, shown next to the item (never recorded by themselves).
    const drafts: Record<string, ReturnType<typeof readDrafts>> = {};
    for (const item of items) {
      const d = (drafts[item.source] ??= readDrafts(item.source))[draftKey(item)];
      if (d) item.draft = d;
    }
    const c = CHECKS[a as CheckName];
    return { items, decisions: withDecisions(items), missing, title: c.title, question: c.question };
  }
  throw new Error('Unknown list.');
}

/** Every list on the Label page: decisions each dataset asks for, then the checks from the latest run. */
export function queueSummaries(): QueueSummary[] {
  const out: QueueSummary[] = [];
  for (const ds of datasets()) {
    if (ds.labels !== 'coco' || !ds.ask || !cocoIndex(ds)) continue;
    for (const [cls, ask] of Object.entries(ds.ask)) {
      const id = askQueueId(ds.id, cls);
      const q = queue(id);
      out.push({ id, group: 'ask', dataset: ds.name, title: ask.question, question: ask.question, total: q.items.length, decided: Object.values(q.decisions).filter(Boolean).length });
    }
  }
  if (labelCheckRows()) {
    for (const name of Object.keys(CHECKS) as CheckName[]) {
      const id = `check/${name}`;
      const q = queue(id);
      out.push({ id, group: 'check', dataset: null, title: CHECKS[name].title, question: CHECKS[name].question, total: q.items.length, decided: Object.values(q.decisions).filter(Boolean).length });
    }
  }
  return out;
}
