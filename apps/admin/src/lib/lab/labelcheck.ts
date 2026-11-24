import { isWasteClass, type WasteClass } from './classes';
import { fromFrame, frameBox, type CocoPhoto } from './coco';
import type { DatasetEntry } from './datasets';
import { emptyRelabels, type Relabels } from './relabels';
import { CHECKS, checkQueueId, effectiveBoxes, imageUrl, type Box, type CheckName, type ReviewItem } from './review';
import type { YoloRow } from './yolo';

/** One row of label_check.csv (written by the baseline notebook). source = dataset id. */
export interface LabelCheckRow {
  issue: string;
  source: string;
  photo_ref: string;
  box_ref: string;
  split: string;
  label_class: string;
  model_class: string;
  confidence: number;
  box: Box; // normalised to the training image: the photo, or its centre square for centre-cropped datasets
}

const FIELDS = ['issue', 'source', 'photo_ref', 'box_ref', 'split', 'label_class', 'model_class', 'confidence', 'x1', 'y1', 'x2', 'y2'];

/** Minimal CSV reader (quoted fields, doubled quotes, CRLF), enough for Python's csv module output. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f !== ''));
}

export function parseLabelCheck(text: string): LabelCheckRow[] {
  const [head, ...rows] = parseCsv(text);
  if (!head || FIELDS.some((f, i) => head[i] !== f)) throw new Error(`label_check.csv has unexpected columns. Expected: ${FIELDS.join(',')}`);
  return rows.map((r) => ({
    issue: r[0], source: r[1], photo_ref: r[2], box_ref: r[3], split: r[4], label_class: r[5], model_class: r[6],
    confidence: Number(r[7]), box: { x1: Number(r[8]), y1: Number(r[9]), x2: Number(r[10]), y2: Number(r[11]) },
  }));
}

export interface PhotoLookup {
  dataset(id: string): DatasetEntry | null;
  /** YOLO dataset photo: its label lines, or null when the photo is not on this computer. */
  yolo(datasetId: string, photoRef: string): YoloRow[] | null;
  /** COCO dataset photo, or null when its labels are not on this computer. */
  coco(datasetId: string, photoRef: string): CocoPhoto | null;
  /** The saved decisions of a dataset, so the boxes shown are the ones training would use. */
  relabels?(datasetId: string): Relabels;
}

export type BaseBox = { ref: string; cls: WasteClass; box: Box };

/** The boxes of a YOLO photo that training can use (classes mapped to one of the six labels), with their box refs. */
export function yoloBase(ds: DatasetEntry, photoRef: string, labels: YoloRow[]): BaseBox[] {
  return labels.flatMap((l) => { const c = ds.classIds?.[l.cls]; return isWasteClass(c) ? [{ ref: `${photoRef}#${l.line}`, cls: c, box: l.box }] : []; });
}

/** The same for a COCO photo (boxes inside the training frame, classes through the dataset's classMap). */
export function cocoBase(ds: DatasetEntry, photo: CocoPhoto): BaseBox[] {
  return photo.boxes.flatMap((b) => { const c = ds.classMap?.[b.name]; return isWasteClass(c) ? [{ ref: `${photo.split}/${b.ann.id}`, cls: c, box: b.box }] : []; });
}

/** Items for one "check after training" queue. Rows whose photo is not on this computer are counted as missing. */
export function labelCheckItems(rows: LabelCheckRow[], check: CheckName, lookup: PhotoLookup) {
  const items: ReviewItem[] = [];
  let missing = 0;
  for (const r of rows) {
    if (r.issue !== CHECKS[check].issue) continue;
    const ds = lookup.dataset(r.source);
    if (!ds) { missing++; continue; }
    const boxRef = r.box_ref || null;
    let target: Box, context: ReviewItem['context'], crop: Box | null = null;
    const base: BaseBox[] = [];
    if (ds.labels === 'yolo') {
      const labels = lookup.yolo(ds.id, r.photo_ref);
      if (!labels) { missing++; continue; }
      target = r.box;
      context = labels
        .filter((l) => `${r.photo_ref}#${l.line}` !== boxRef)
        .map((l) => ({ box: l.box, label: ds.classIds?.[l.cls] ?? `class ${l.cls}` }));
      base.push(...yoloBase(ds, r.photo_ref, labels));
    } else {
      const photo = lookup.coco(ds.id, r.photo_ref);
      if (!photo) { missing++; continue; }
      const { width, height } = photo.image;
      target = fromFrame(r.box, photo.frame, width, height);
      crop = ds.prepare === 'centre-crop' ? frameBox(photo.frame, width, height) : null;
      context = photo.boxes
        .filter((b) => `${photo.split}/${b.ann.id}` !== boxRef)
        .map((b) => ({ box: b.box, label: ds.classMap?.[b.name] ?? b.name }));
      base.push(...cocoBase(ds, photo));
    }
    const labelClass = isWasteClass(r.label_class) ? r.label_class : null;
    items.push({
      id: `${ds.id}:${check}:${boxRef ?? r.photo_ref}:${items.length}`,
      queue: checkQueueId(check),
      source: ds.id,
      photoRef: r.photo_ref,
      boxRef: check === 'missing-box' ? null : boxRef,
      imageUrl: imageUrl(ds.id, r.photo_ref),
      target,
      context,
      crop,
      labelText: labelClass ? `Labelled ${labelClass}. ${CHECKS[check].question}` : CHECKS[check].question,
      // e.g. "Labelled paper. Which is right?" with "Model says: food_waste" below it
      suggestion: { cls: isWasteClass(r.model_class) ? r.model_class : '', confidence: r.confidence },
      preselect: labelClass,
      boxes: effectiveBoxes(base, lookup.relabels?.(ds.id) ?? emptyRelabels(), r.photo_ref),
    });
  }
  return { items, missing };
}
