import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { addedBoxes, addedBoxRef, emptyRelabels, formatBoxDecision, isValidDecision, parseBoxDecision, parseRelabels, serializeRelabels, withDecision } from './relabels';
import { parseRegistry, type DatasetEntry } from './datasets';
import { askItems, boxInFrame, cocoPhotos, cocoReadiness, fromFrame, photoFrame, type Coco } from './coco';
import { parseYoloLines } from './yolo';
import { labelCheckItems, parseCsv, parseLabelCheck } from './labelcheck';
import { applyRequest, confirmRequest, discardRequest, editChanges, nextUndecided, undoRequest } from './review-actions';
import { decisionFor, effectiveBoxes, type ReviewItem } from './review';
import { parseDrafts } from './drafts';
import { commonFingerprint, parseExperiment, sortExperiments } from './experiments';
import { isImageSize, isModelId, MODELS, runName } from './models';
import { AUGMENTATIONS, BUILTIN_PIPELINES, checkAugment, checkRepeat, DEFAULT_AUGMENT, describeChanges, isOn, parsePipeline, serializePipeline, slugify, withRepeat } from './pipeline';
import { centreSquare, clipBox, flipBox, flipBoxVertical, letterbox, mosaicBox, perspectiveBox, perspectivePoint, perspectiveSource, relativeToFrame, rotatedSize, rotateBox, shearBox, shiftBox, stepsFor, zoomBox } from './preprocess';
import { buildRunNotebook, configCell } from './notebook';
import { STEPS, stepFor } from './steps';
import { groupMembers, isBox, looksLikeSameItem, packName, setItemBreak, signature, similarity, stemFor, suggestItems, takenAtFromName, yoloLine } from './own-photos';

const REGISTRY_TEXT = fs.readFileSync(path.resolve(__dirname, '../../../../../ml/datasets.json'), 'utf8');
const REGISTRY = parseRegistry(REGISTRY_TEXT);
const MALAY = REGISTRY.find((d) => d.id === 'malaysian-trash')!;
const GARBAGE = REGISTRY.find((d) => d.id === 'garbage-classification-subset')!;
// The registry no longer asks about Malaysian Trash (paper and cardboard are one label), but the ask machinery stays generic.
const { 'm-paper': _askPaper, 'm-composite': _askMixed, ...ASK_MAP } = MALAY.classMap!;
const MALAY_ASK = { ...MALAY, classMap: ASK_MAP, ask: { 'm-paper': { question: 'Paper or cardboard?', suggest: 'paper' }, 'm-composite': { question: 'Mixed material: which is closest?', suggest: 'general_waste' } } };

describe('dataset list (ml/datasets.json)', () => {
  it('reads the real file', () => {
    expect(REGISTRY.map((d) => d.id)).toEqual(['garbage-classification-subset', 'malaysian-trash', 'real-world-waste', 'household-waste', 'mrs-waste', 'bower-waste', 'snappick-photos']);
    expect(MALAY.ask).toBeUndefined();
    expect(MALAY.classMap).toMatchObject({ 'm-paper': 'paper', 'm-composite': 'general_waste' });
  });
  it('explains mistakes clearly', () => {
    const bad = (patch: Partial<DatasetEntry>) => JSON.stringify({ format: 1, datasets: [{ ...GARBAGE, ...patch }] });
    expect(() => parseRegistry(bad({ id: 'Glass Set' }))).toThrow(/lowercase/);
    expect(() => parseRegistry(bad({ classIds: ['glas'] }))).toThrow(/glas/);
    expect(() => parseRegistry(bad({ test: {} }))).toThrow(/test/);
    expect(() => parseRegistry(JSON.stringify({ format: 1, datasets: [GARBAGE, GARBAGE] }))).toThrow(/twice/);
    expect(MALAY.sidewaysPhotos).toBe('turn-clockwise');
    expect(() => parseRegistry(bad({ sidewaysPhotos: 'turn-clockwise' }))).toThrow(/only applies to COCO/);
    expect(() => parseRegistry(JSON.stringify({ format: 1, datasets: [{ ...MALAY, sidewaysPhotos: 'flip' }] }))).toThrow(/turn-clockwise/);
  });
});

describe('decision files', () => {
  it('parses, validates and writes sorted, stable JSON', () => {
    const r = parseRelabels('{"format":1,"photos":{"b.jpg":"drop"},"boxes":{"x#10":"food_waste","x#2":"delete"}}', 't');
    expect(Object.keys(JSON.parse(serializeRelabels(withDecision(r, 'boxes', 'a#1', 'glass'))).boxes)).toEqual(['a#1', 'x#2', 'x#10']);
    expect(() => parseRelabels('{"format":1,"boxes":{"x#1":"cardbord"}}', 't')).toThrow(/x#1/);
    expect(() => withDecision(emptyRelabels(), 'photos', 'x', 'cardboard')).toThrow();
  });
  it('reads box decisions with a box (same cases as the notebook)', () => {
    expect(parseBoxDecision('glass')).toEqual({ cls: 'glass', box: null, delete: false });
    expect(parseBoxDecision('delete')).toEqual({ cls: null, box: null, delete: true });
    expect(parseBoxDecision('keep')).toEqual({ cls: null, box: null, delete: false });
    expect(parseBoxDecision(undefined)).toEqual({ cls: null, box: null, delete: false });
    expect(parseBoxDecision('glass@0.1,0.2,0.5,0.9')).toEqual({ cls: 'glass', box: { x1: 0.1, y1: 0.2, x2: 0.5, y2: 0.9 }, delete: false });
    expect(parseBoxDecision('@0.1,0.2,0.5,0.9')).toMatchObject({ cls: null, box: { x1: 0.1, y2: 0.9 } });
    for (const bad of ['cardboard@0.1,0.2,0.5,0.9', 'glass@0.5,0.2,0.1,0.9', 'glass@0.1,0.2,1.5,0.9', 'glass@0.1,0.2,0.102,0.9', 'nonsense']) {
      expect(parseBoxDecision(bad)).toBeNull();
    }
    expect(formatBoxDecision('metal', { x1: 0.123456, y1: 0, x2: 1.2, y2: 0.5 })).toBe('metal@0.1235,0,1,0.5');
    expect(parseBoxDecision(formatBoxDecision(null, { x1: 0.1, y1: 0.1, x2: 0.5, y2: 0.5 }))).toMatchObject({ cls: null, box: { x1: 0.1, y2: 0.5 } });
  });
  it('keeps added boxes in order and needs a class and a box for them', () => {
    const rel = parseRelabels('{"format":1,"photos":{},"boxes":{"p.jpg#+2":"metal@0.2,0.2,0.4,0.4","p.jpg#+1":"glass@0.5,0.5,0.9,0.9","p.jpg#3":"@0.1,0.1,0.6,0.6","q.jpg#+1":"paper@0.1,0.1,0.2,0.2"}}', 't');
    expect(addedBoxes(rel, 'p.jpg').map((a) => [a.ref, a.cls])).toEqual([['p.jpg#+1', 'glass'], ['p.jpg#+2', 'metal']]);
    expect(addedBoxes(rel, 'none.jpg')).toEqual([]);
    expect(() => parseRelabels('{"format":1,"boxes":{"p.jpg#+1":"glass"}}', 't')).toThrow(/p\.jpg#\+1/);
    expect(() => parseRelabels('{"format":1,"boxes":{"p.jpg#+1":"@0.1,0.1,0.5,0.5"}}', 't')).toThrow(/p\.jpg#\+1/);
    expect(isValidDecision('boxes', '@0.1,0.1,0.5,0.5', 'p.jpg#3')).toBe(true);
    expect(isValidDecision('boxes', 'glass', addedBoxRef('p.jpg', 1))).toBe(false);
    expect(Object.keys(JSON.parse(serializeRelabels(rel)).boxes)).toEqual(['p.jpg#+1', 'p.jpg#+2', 'p.jpg#3', 'q.jpg#+1']);
  });
});

describe('editing the boxes of a photo', () => {
  const b = (x1: number, y1: number, x2: number, y2: number) => ({ x1, y1, x2, y2 });
  const item = { photoRef: 'images/a.jpg', boxRef: 'images/a.jpg#1' as string | null };
  const before = [
    { ref: 'images/a.jpg#1', cls: 'plastic' as const, box: b(0.1, 0.1, 0.5, 0.5), base: { cls: 'plastic' as const, box: b(0.1, 0.1, 0.5, 0.5) } },
    { ref: 'images/a.jpg#2', cls: 'glass' as const, box: b(0.6, 0.6, 0.9, 0.9), base: { cls: 'glass' as const, box: b(0.6, 0.6, 0.9, 0.9) } },
  ];
  const same = before.map((x) => ({ ...x }));
  it('records only what changed and marks the item done', () => {
    expect(editChanges(item, before, same, emptyRelabels())).toEqual([{ scope: 'boxes', ref: 'images/a.jpg#1', value: 'keep' }]);
    const moved = [{ ...same[0], box: b(0.2, 0.2, 0.6, 0.6) }, { ...same[1], cls: 'metal' as const }];
    expect(editChanges(item, before, moved, emptyRelabels())).toEqual([
      { scope: 'boxes', ref: 'images/a.jpg#1', value: '@0.2,0.2,0.6,0.6' },
      { scope: 'boxes', ref: 'images/a.jpg#2', value: 'metal' },
    ]);
    expect(editChanges(item, before, [same[0]], emptyRelabels())).toEqual([{ scope: 'boxes', ref: 'images/a.jpg#2', value: 'delete' }, { scope: 'boxes', ref: 'images/a.jpg#1', value: 'keep' }]);
  });
  it('adds drawn boxes with the next free number and clears a box put back', () => {
    const rel = { format: 1 as const, photos: {}, boxes: { 'images/a.jpg#1': '@0.2,0.2,0.6,0.6', 'images/a.jpg#+3': 'paper@0.1,0.1,0.2,0.2' } };
    const edited = [...same, { ref: null, cls: 'food_waste' as const, box: b(0.7, 0.1, 0.9, 0.3), base: null }];
    const changes = editChanges(item, before, edited, rel);
    expect(changes).toContainEqual({ scope: 'boxes', ref: 'images/a.jpg#1', value: null });
    expect(changes).toContainEqual({ scope: 'boxes', ref: 'images/a.jpg#+4', value: 'food_waste@0.7,0.1,0.9,0.3' });
    // a missing-box photo is kept per photo
    expect(editChanges({ photoRef: 'images/a.jpg', boxRef: null }, before, same, emptyRelabels())).toEqual([{ scope: 'photos', ref: 'images/a.jpg', value: 'keep' }]);
  });
  it('shows the saved decisions in the boxes of a photo', () => {
    const rel = { format: 1 as const, photos: {}, boxes: { 'p#1': 'delete', 'p#2': 'metal@0.1,0.1,0.4,0.4', 'p#+1': 'paper@0.5,0.5,0.9,0.9' } };
    const out = effectiveBoxes([{ ref: 'p#1', cls: 'glass', box: b(0, 0, 1, 1) }, { ref: 'p#2', cls: 'glass', box: b(0.2, 0.2, 0.5, 0.5) }], rel, 'p');
    expect(out.map((x) => [x.ref, x.cls])).toEqual([['p#2', 'metal'], ['p#+1', 'paper']]);
    expect(out[0].base).toEqual({ cls: 'glass', box: b(0.2, 0.2, 0.5, 0.5) });
    expect(out[1].base).toBeNull();
  });
  it('reads drafts and skips the ones it does not understand', () => {
    const d = parseDrafts(JSON.stringify({ format: 1, items: {
      a: { kind: 'add', cls: 'glass', box: b(0.1, 0.1, 0.5, 0.5), by: 'Claude', confidence: 'medium', note: 'can' },
      b: { kind: 'add', box: b(0.1, 0.1, 0.5, 0.5) }, c: { kind: 'move', box: b(0.5, 0.1, 0.1, 0.5) }, d: { kind: 'delete' }, e: { kind: 'zoom' },
    } }));
    expect(Object.keys(d)).toEqual(['a', 'd']);
    expect(parseDrafts('not json')).toEqual({});
  });
});

describe('YOLO labels (same as the notebook)', () => {
  it('keeps line numbers, converts polygons, clamps and skips empty boxes', () => {
    const rows = parseYoloLines('3 0.5 0.5 0.4 0.4\n\nbad\n5 1.2 0.5 0.3 0.0\n2 0.1 0.1 0.2 0.1 0.3 0.4\n1 0.5 0.5 1.5 0.2\n');
    expect(rows.map((r) => [r.line, r.cls])).toEqual([[1, 3], [5, 2], [6, 1]]);
  });
});

const coco: Coco = {
  categories: [{ id: 1, name: 'm-paper' }, { id: 2, name: 's-litter' }, { id: 3, name: 's-e-waste' }],
  images: [{ id: 1, file_name: 'a.jpg', width: 640, height: 480 }, { id: 2, file_name: 'b.jpg', width: 640, height: 480 }, { id: 3, file_name: 'c.jpg', width: 640, height: 480 }],
  annotations: [
    { id: 10, image_id: 1, category_id: 1, bbox: [200, 100, 120, 120] },
    { id: 11, image_id: 1, category_id: 2, bbox: [330, 100, 100, 100] },
    { id: 12, image_id: 2, category_id: 1, bbox: [200, 100, 120, 120] },
    { id: 13, image_id: 2, category_id: 3, bbox: [330, 100, 100, 100] },
    { id: 14, image_id: 3, category_id: 2, bbox: [200, 100, 120, 120] },
  ],
};

describe('COCO datasets (same rules as the notebook)', () => {
  it('uses the centre square only for centre-cropped datasets', () => {
    expect(photoFrame(640, 480, true)).toEqual({ left: 80, top: 0, width: 480, height: 480 });
    expect(boxInFrame([0, 0, 100, 100], photoFrame(640, 480, true))).toBeNull();
    expect(boxInFrame([0, 0, 100, 100], photoFrame(640, 480, false))).not.toBeNull();
    expect(fromFrame({ x1: 0, y1: 0, x2: 1, y2: 1 }, photoFrame(640, 480, true), 640, 480).x1).toBe(80 / 640);
  });
  it('lists the boxes needing a decision and counts what is ready', () => {
    const photos = cocoPhotos(MALAY_ASK, 'train', 'train', coco);
    const items = askItems(MALAY_ASK, photos, 'm-paper', 'ask/malaysian-trash/m-paper');
    expect(items.map((i) => [i.boxRef, i.photoRef, i.preselect, i.labelText])).toEqual([['train/10', 'train/1', 'paper', 'Paper or cardboard?']]);
    expect(items[0].imageUrl).toBe('/api/lab/image?dataset=malaysian-trash&ref=train%2F1');
    expect(cocoReadiness(MALAY_ASK, photos, emptyRelabels())).toMatchObject({ ready: 1, waitingPhotos: 1, waitingBoxes: 1 });
    const decided = cocoReadiness(MALAY_ASK, photos, { format: 1, photos: {}, boxes: { 'train/10': 'metal' } });
    expect(decided).toMatchObject({ ready: 2, waitingPhotos: 0 });
    expect(decided.boxes.metal).toBe(1);
    expect(cocoReadiness(MALAY_ASK, photos, { format: 1, photos: { 'train/1': 'drop' }, boxes: {} }).waitingPhotos).toBe(0);
  });
  it('counts moved and added boxes in the right class', () => {
    const photos = cocoPhotos(MALAY_ASK, 'train', 'train', coco);
    const base = cocoReadiness(MALAY_ASK, photos, { format: 1, photos: {}, boxes: { 'train/10': 'metal' } });
    const moved = cocoReadiness(MALAY_ASK, photos, { format: 1, photos: {}, boxes: { 'train/10': 'metal@0.2,0.2,0.5,0.5' } });
    expect(moved.boxes).toEqual(base.boxes);
    const added = cocoReadiness(MALAY_ASK, photos, { format: 1, photos: {}, boxes: { 'train/10': 'metal', 'train/1#+1': 'glass@0.1,0.1,0.3,0.3' } });
    expect(added.boxes.glass).toBe(base.boxes.glass + 1);
    expect(cocoReadiness(MALAY_ASK, photos, { format: 1, photos: {}, boxes: { 'train/10': 'delete' } }).waitingPhotos).toBe(0);
  });
});

const csv = [
  'issue,source,photo_ref,box_ref,split,label_class,model_class,confidence,x1,y1,x2,y2',
  'wrong class?,garbage-classification-subset,"data/my, photo.jpg","data/my, photo.jpg#2",train,paper,food_waste,0.810,0.1,0.1,0.5,0.5',
  'missing box?,malaysian-trash,valid/7,,val,,general_waste,0.700,0,0,1,1',
  'box not found,garbage-classification-subset,gone.jpg,gone.jpg#1,val,general_waste,,0.000,0,0,0.5,0.5',
  'wrong class?,removed-dataset,x.jpg,x.jpg#1,val,paper,glass,0.900,0,0,0.5,0.5',
].join('\r\n');

describe('check after training', () => {
  it('reads the notebook CSV and builds items for any dataset', () => {
    expect(parseCsv('a,"b,""c"""\r\n1,2\r\n')).toEqual([['a', 'b,"c"'], ['1', '2']]);
    const rows = parseLabelCheck(csv);
    const photo = cocoPhotos(MALAY, 'valid', 'valid', {
      categories: [{ id: 1, name: 's-litter' }], images: [{ id: 7, file_name: 'x.jpg', width: 640, height: 480 }],
      annotations: [{ id: 70, image_id: 7, category_id: 1, bbox: [200, 100, 120, 120] }],
    })[0];
    const lookup = {
      dataset: (id: string) => REGISTRY.find((d) => d.id === id) ?? null,
      yolo: (_: string, ref: string) => (ref === 'gone.jpg' ? null : parseYoloLines('1 0.5 0.5 0.2 0.2\n3 0.3 0.3 0.4 0.4\n')),
      coco: (_: string, ref: string) => (ref === 'valid/7' ? photo : null),
    };
    const wrong = labelCheckItems(rows, 'wrong-class', lookup);
    expect(wrong.items).toHaveLength(1);
    expect(wrong.missing).toBe(1); // the row of a dataset no longer in the list
    expect(wrong.items[0]).toMatchObject({ source: 'garbage-classification-subset', boxRef: 'data/my, photo.jpg#2', preselect: 'paper' });
    expect(wrong.items[0].context.map((c) => c.label)).toEqual(['general_waste']);
    const missing = labelCheckItems(rows, 'missing-box', lookup);
    expect(missing.items[0].boxRef).toBeNull();
    expect(missing.items[0].target.x1).toBeCloseTo(80 / 640);
    expect(labelCheckItems(rows, 'box-not-found', lookup)).toMatchObject({ items: [], missing: 1 });
  });
});

function item(id: string, photoRef: string, boxRef: string | null): ReviewItem {
  return { id, queue: 'q', source: 'malaysian-trash', photoRef, boxRef, imageUrl: '', target: { x1: 0, y1: 0, x2: 1, y2: 1 }, context: [], crop: null, labelText: '', suggestion: null, preselect: 'paper' };
}

describe('labelling actions', () => {
  const items = [item('a', 'train/1', 'train/10'), item('b', 'train/1', 'train/11'), item('c', 'train/2', 'train/12')];
  it('save, skip photo, undo', () => {
    expect(confirmRequest(items[0], 'general_waste')).toEqual({ dataset: 'malaysian-trash', scope: 'boxes', ref: 'train/10', value: 'general_waste' });
    expect(confirmRequest(items[0], 'none')?.value).toBe('delete');
    expect(confirmRequest(item('m', 'valid/7', null), null)).toEqual({ dataset: 'malaysian-trash', scope: 'photos', ref: 'valid/7', value: 'keep' });
    let d = applyRequest(items, {}, discardRequest(items[0]));
    expect(d).toMatchObject({ a: { value: 'drop' }, b: { value: 'drop' } });
    expect(nextUndecided(items, d, 0)).toBe(2);
    d = applyRequest(items, d, undoRequest(items[1], d.b!));
    expect([d.a, d.b]).toEqual([null, null]);
  });
  it('reads recorded decisions; a skipped photo wins over a box decision', () => {
    const store = { 'malaysian-trash': { format: 1 as const, photos: { 'train/1': 'drop' }, boxes: { 'train/12': 'glass' } } };
    expect(decisionFor(items[0], store)).toEqual({ scope: 'photos', value: 'drop' });
    expect(decisionFor(items[2], store)).toEqual({ scope: 'boxes', value: 'glass' });
  });
});

describe('training runs', () => {
  it('names runs by model, length and a free number', () => {
    expect(runName('yolo11s', 100, ['yolo11s-100ep-1', 'yolo11s-100ep-2'])).toBe('yolo11s-100ep-3');
  });
  it('adds the picture size to the name only when it is not the default 384', () => {
    expect(runName('yolo11s', 100, [], 384)).toBe('yolo11s-100ep-1');
    expect(runName('yolo11s', 100, ['yolo11s-100ep-512-1'], 512)).toBe('yolo11s-100ep-512-2');
    expect(runName('yolo11s', 100, ['yolo11s-100ep-512-1'])).toBe('yolo11s-100ep-1');
  });
  it('writes the picture size into the notebook settings (384 unless chosen)', () => {
    const template = JSON.stringify({ cells: [{ cell_type: 'code', source: ['# LAB-CONFIG'] }] });
    const cellOf = (imgsz?: number) => JSON.parse(buildRunNotebook(template, { experiment: 'a', model: 'yolo11s', epochs: 50, imgsz, datasets: [GARBAGE], relabels: {} })).cells[0].source.join('');
    expect(cellOf()).toContain('IMGSZ = 384');
    expect(cellOf(512)).toContain('IMGSZ = 512');
    expect(isImageSize(512)).toBe(true);
    expect(isImageSize(640)).toBe(false);
  });
  it('adds the pipeline id to the run name only when it is not the standard one', () => {
    expect(runName('yolo11s', 100, [], 384, 'real-scenes')).toBe('yolo11s-100ep-real-scenes-1');
    expect(runName('yolo11s', 100, ['yolo11s-100ep-512-my-mix-1'], 512, 'my-mix')).toBe('yolo11s-100ep-512-my-mix-2');
    expect(runName('yolo11s', 100, [], 384, 'standard')).toBe('yolo11s-100ep-1');
  });
  it('writes the pipeline into the notebook settings: its augmentation values and repeats, for datasets in the run only', () => {
    const template = JSON.stringify({ cells: [{ cell_type: 'code', source: ['# LAB-CONFIG'] }] });
    const real = BUILTIN_PIPELINES.find((x) => x.id === 'real-scenes')!;
    const cellOf = (pipeline?: typeof real, datasets = [GARBAGE, MALAY]) =>
      JSON.parse(buildRunNotebook(template, { experiment: 'a', model: 'yolo11s', epochs: 50, pipeline, datasets, relabels: {} })).cells[0].source.join('');
    const standard = cellOf();
    expect(standard).toContain('RECIPE = "standard"');
    expect(standard).toContain('"fliplr":0.5');
    expect(standard).toContain('REPEAT = json.loads(r"""{}""")');
    const angles = cellOf(real);
    expect(angles).toContain('RECIPE = "real-scenes"');
    expect(angles).toContain('"degrees":15');
    expect(angles).toContain('"perspective":0.0005');
    expect(angles).toContain('REPEAT = json.loads(r"""{"malaysian-trash":3}""")');
    expect(cellOf(real, [GARBAGE])).toContain('REPEAT = json.loads(r"""{}""")');
  });
  it('fills the notebook settings cell with the choices and decisions', () => {
    const template = JSON.stringify({ cells: [{ cell_type: 'markdown', source: ['x'] }, { cell_type: 'code', source: ['# LAB-CONFIG: defaults\n', 'EXPERIMENT = "x"'] }] });
    const rel = { 'malaysian-trash': { format: 1 as const, photos: {}, boxes: { 'train/10': 'general_waste' } } };
    const nb = JSON.parse(buildRunNotebook(template, { experiment: 'yolo11m-50ep-1', model: 'yolo11m', epochs: 50, datasets: [GARBAGE, MALAY], relabels: rel }));
    const src = nb.cells[1].source.join('');
    expect(src).toContain('EXPERIMENT = "yolo11m-50ep-1"');
    expect(src).toContain('ARCHITECTURE = "yolo11m"');
    expect(src).toContain('EPOCHS = 50');
    expect(src).toContain('"train/10":"general_waste"');
    expect(src).toContain('"garbage-classification-subset":{"format":1,"photos":{},"boxes":{}}');
    expect(() => configCell({ experiment: 'Bad Name', model: 'yolo11s', epochs: 50, datasets: [], relabels: {} })).toThrow(/Run names/);
    expect(() => buildRunNotebook(JSON.stringify({ cells: [] }), { experiment: 'a', model: 'b', epochs: 1, datasets: [], relabels: {} })).toThrow(/LAB-CONFIG/);
    expect(src).toContain('OUT = Path("/kaggle/working")');
    expect(nb.metadata?.accelerator).toBeUndefined();
  });
});

describe('results', () => {
  const run = (name: string, first: number, all: number, fp = 'f1') => parseExperiment(`${name}.json`, JSON.stringify({
    format: 2, experiment: name, map50: all, datasets: [{ id: 'garbage-classification-subset', name: 'G' }], map50_by_dataset: { 'garbage-classification-subset': first }, test_set_fingerprint: fp,
  }));
  it('ranks by the first dataset and spots runs tested on other photos', () => {
    const rows = sortExperiments([run('a', 0.85, 0.8), run('b', 0.9, 0.7), run('c', 0.85, 0.82, 'f2')]);
    expect(rows.map((r) => r.result?.experiment)).toEqual(['b', 'c', 'a']);
    expect(commonFingerprint(rows)).toBe('f1');
    expect(parseExperiment('x.json', '{"format":1,"map50":1}').error).toMatch(/current notebook/);
  });
});

describe('files on this computer', () => {
  it('saves decisions per dataset, refuses unknown datasets and paths outside a folder, and files run outputs', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-'));
    fs.writeFileSync(path.join(dir, 'datasets.json'), REGISTRY_TEXT);
    process.env.LAB_ML_DIR = dir;
    const data = await import('./server/data');
    const runs = await import('./server/runs');
    expect(data.insideRoot(dir, '../escape.txt')).toBeNull();
    await Promise.all([
      data.saveDecision('malaysian-trash', 'boxes', 'train/10', 'general_waste'),
      data.saveDecision('malaysian-trash', 'photos', 'train/2', 'drop'),
    ]);
    expect(data.readRelabels('malaysian-trash')).toEqual({ format: 1, photos: { 'train/2': 'drop' }, boxes: { 'train/10': 'general_waste' } });
    await expect(data.saveDecision('../etc', 'photos', 'x', 'drop')).rejects.toThrow(/Unknown dataset/);
    // Several changes in one write: all of them, or none when one is not valid.
    await data.saveDecisions('malaysian-trash', [
      { scope: 'boxes', ref: 'train/11', value: '@0.1,0.1,0.5,0.5' },
      { scope: 'boxes', ref: 'train/2#+1', value: 'glass@0.2,0.2,0.4,0.4' },
      { scope: 'boxes', ref: 'train/10', value: null },
    ]);
    expect(data.readRelabels('malaysian-trash').boxes).toEqual({ 'train/11': '@0.1,0.1,0.5,0.5', 'train/2#+1': 'glass@0.2,0.2,0.4,0.4' });
    await expect(data.saveDecisions('malaysian-trash', [{ scope: 'boxes', ref: 'train/12', value: 'metal' }, { scope: 'boxes', ref: 'train/2#+2', value: 'metal' }])).rejects.toThrow();
    expect(Object.keys(data.readRelabels('malaysian-trash').boxes)).toEqual(['train/2#+1', 'train/11']);
    expect(fs.readdirSync(path.join(dir, 'relabels'))).toEqual(['malaysian-trash.json']);
    const n = 'yolo11s-100ep-1';
    expect(runs.outputTarget(n, `${n}.json`)).toEqual([path.join(dir, 'baseline', 'experiments', `${n}.json`), path.join(dir, 'data', 'models', n, `${n}.json`)]);
    expect(runs.outputTarget(n, 'label_check/label_check.csv')[0]).toBe(path.join(dir, 'data', 'label_check', 'label_check.csv'));
    expect(runs.outputTarget(n, '../../evil.json')).toEqual([]);
    expect(runs.outputTarget(n, 'other-run.json')).toEqual([]);
    expect(runs.readRuns()).toEqual([]);
  });
});

describe('preprocessing figure geometry', () => {
  const box = { x1: 0.2, y1: 0.3, x2: 0.4, y2: 0.7 };
  it('keeps the centre square of a portrait and a landscape photo', () => {
    const p = centreSquare(300, 400);
    expect(p.x1).toBe(0); expect(p.x2).toBe(1);
    expect(p.y1).toBeCloseTo(0.125); expect(p.y2).toBeCloseTo(0.875);
    const l = centreSquare(400, 300);
    expect(l.x1).toBeCloseTo(0.125); expect(l.y1).toBe(0);
  });
  it('moves a box onto the centre square', () => {
    const frame = centreSquare(300, 400);
    const b = relativeToFrame({ x1: 0, y1: 0.125, x2: 1, y2: 0.875 }, frame);
    expect(b).toEqual({ x1: 0, y1: 0, x2: 1, y2: 1 });
  });
  it('clips boxes and drops those that mostly leave the picture', () => {
    expect(clipBox({ x1: -0.1, y1: 0.2, x2: 0.3, y2: 0.6 })).toEqual({ x1: 0, y1: 0.2, x2: 0.3, y2: 0.6 });
    expect(clipBox({ x1: -0.8, y1: 0.2, x2: 0.1, y2: 0.6 })).toBeNull();
  });
  it('flips a box left to right', () => {
    expect(flipBox(box)).toEqual({ x1: 0.6, y1: 0.3, x2: 0.8, y2: 0.7 });
    const twice = flipBox(flipBox(box));
    expect(twice.x1).toBeCloseTo(box.x1); expect(twice.x2).toBeCloseTo(box.x2);
  });
  it('letterboxes a wide photo into a square with grey bars top and bottom', () => {
    const lb = letterbox(400, 200, 384);
    expect([lb.width, lb.height, lb.left, lb.top]).toEqual([384, 192, 0, 96]);
    expect(lb.move({ x1: 0, y1: 0, x2: 1, y2: 1 })).toEqual({ x1: 0, y1: 0.25, x2: 1, y2: 0.75 });
  });
  it('rotates a box about the centre: 0 degrees changes nothing, 90 degrees swaps width and height', () => {
    const same = rotateBox(box, 0, 384, 384)!;
    expect(same.x1).toBeCloseTo(0.2); expect(same.y2).toBeCloseTo(0.7);
    const r = rotateBox({ x1: 0.4, y1: 0.45, x2: 0.6, y2: 0.55 }, 90, 384, 384)!;
    expect(r.x2 - r.x1).toBeCloseTo(0.1); expect(r.y2 - r.y1).toBeCloseTo(0.2);
    // A tilted item gets a looser (larger) upright box.
    const t = rotateBox({ x1: 0.4, y1: 0.45, x2: 0.6, y2: 0.55 }, 15, 384, 384)!;
    expect((t.x2 - t.x1) * (t.y2 - t.y1)).toBeGreaterThan(0.2 * 0.1);
    expect(rotatedSize(384, 384, 90)).toEqual({ width: 384, height: 384 });
  });
  it('zooms in on the centre and drops boxes that leave', () => {
    const z = zoomBox({ x1: 0.4, y1: 0.4, x2: 0.6, y2: 0.6 }, 2)!;
    expect(z.x1).toBeCloseTo(0.3); expect(z.x2).toBeCloseTo(0.7);
    expect(zoomBox({ x1: 0, y1: 0, x2: 0.1, y2: 0.1 }, 2)).toBeNull();
  });
  it('places a box on its tile of the 2 x 2 mosaic', () => {
    expect(mosaicBox({ x1: 0, y1: 0, x2: 1, y2: 1 }, 1, 0)).toEqual({ x1: 0.5, y1: 0, x2: 1, y2: 0.5 });
    expect(mosaicBox({ x1: 0, y1: 0, x2: 1, y2: 1 }, 0, 1)).toEqual({ x1: 0, y1: 0.5, x2: 0.5, y2: 1 });
  });
  it('shows the crop step only for datasets prepared with a centre crop', () => {
    expect(stepsFor('centre-crop').map((s) => s.id)).toContain('crop');
    expect(stepsFor('as-is').map((s) => s.id)).not.toContain('crop');
    expect(stepsFor(undefined).filter((s) => s.group === 'app')).toHaveLength(3);
  });
});

describe('pipelines', () => {
  it('keeps every built-in recipe valid: slug id, values in range, repeats from 1 to 5', () => {
    for (const p of BUILTIN_PIPELINES) {
      expect(slugify(p.id)).toBe(p.id);
      expect(() => checkAugment(p.augment)).not.toThrow();
      expect(() => checkRepeat(p.repeat)).not.toThrow();
    }
    expect(new Set(BUILTIN_PIPELINES.map((p) => p.id)).size).toBe(BUILTIN_PIPELINES.length);
    expect(BUILTIN_PIPELINES.map((p) => p.id).slice(0, 2)).toEqual(['standard', 'real-scenes']);
  });
  it('has built-in pipelines; standard equals the Ultralytics defaults and real-scenes changes some', () => {
    const [standard, real] = BUILTIN_PIPELINES;
    expect(standard.augment).toEqual(DEFAULT_AUGMENT);
    expect(describeChanges(standard)).toBe('Ultralytics defaults');
    expect(describeChanges(real)).toContain('degrees 15');
    expect(describeChanges(real)).toContain('malaysian-trash photos x3');
  });
  it('checks augmentation values: known names, numbers inside the documented range, whole numbers where needed', () => {
    expect(checkAugment({ degrees: 20 }).degrees).toBe(20);
    expect(checkAugment({}).mosaic).toBe(1);
    expect(() => checkAugment({ perspective: 0.01 })).toThrow(/between 0 and 0.001/);
    expect(() => checkAugment({ bgr: 1 })).toThrow(/Unknown/);
    expect(() => checkAugment({ close_mosaic: 2.5 })).toThrow(/whole number/);
    expect(() => checkAugment({ degrees: 'x' })).toThrow(/number/);
    expect(() => checkAugment([])).toThrow(/object/);
  });
  it('checks repeat settings and leaves out "once"', () => {
    expect(checkRepeat({ 'malaysian-trash': 3, 'garbage-classification-subset': 1 })).toEqual({ 'malaysian-trash': 3 });
    expect(() => checkRepeat({ 'malaysian-trash': 9 })).toThrow(/1 to 5/);
    expect(() => checkRepeat({ 'Bad Id': 2 })).toThrow(/Bad dataset id/);
  });
  it('makes ids from names and round-trips a saved pipeline file', () => {
    expect(slugify('  My mix #1! ')).toBe('my-mix-1');
    expect(slugify('!!!')).toBe('');
    const saved = { format: 1 as const, id: 'my-mix', name: 'My mix', about: '', augment: checkAugment({ degrees: 10 }), repeat: { 'malaysian-trash': 2 } };
    const back = parsePipeline(serializePipeline(saved), 'ml/pipelines/my-mix.json');
    expect(back).toEqual(saved);
    expect(() => parsePipeline('{', 'f.json')).toThrow(/not valid JSON/);
    expect(() => parsePipeline(JSON.stringify({ ...saved, id: 'Not Ok' }), 'f.json')).toThrow(/lowercase/);
    expect(() => parsePipeline(JSON.stringify({ ...saved, augment: { degrees: 999 } }), 'f.json')).toThrow(/f.json: degrees must be between/);
  });
  it('knows which augmentations are on and lists only those as steps', () => {
    const colour = AUGMENTATIONS.find((x) => x.id === 'colour')!;
    expect(isOn(colour, DEFAULT_AUGMENT)).toBe(true);
    expect(isOn(colour, { ...DEFAULT_AUGMENT, hsv_h: 0, hsv_s: 0, hsv_v: 0 })).toBe(false);
    const ids = (a: Record<string, number>) => stepsFor('centre-crop', a).filter((x) => x.group === 'augment').map((x) => x.id);
    expect(ids(DEFAULT_AUGMENT)).toEqual(['aug-flip', 'aug-colour', 'aug-zoom', 'aug-shift', 'aug-mosaic']);
    expect(ids({ ...DEFAULT_AUGMENT, degrees: 15, mosaic: 0, fliplr: 0 })).toEqual(['aug-colour', 'aug-rotate', 'aug-zoom', 'aug-shift']);
  });
});

describe('preprocessing geometry for shear, tilt, shift and vertical flip', () => {
  const box = { x1: 0.4, y1: 0.4, x2: 0.6, y2: 0.6 };
  it('flips upside-down', () => {
    expect(flipBoxVertical({ x1: 0.1, y1: 0.2, x2: 0.3, y2: 0.5 })).toEqual({ x1: 0.1, y1: 0.5, x2: 0.3, y2: 0.8 });
  });
  it('shears: no change at 0 degrees; a sheared box gets wider', () => {
    const none = shearBox(box, 0, 384, 384)!;
    expect(none.x1).toBeCloseTo(0.4); expect(none.x2).toBeCloseTo(0.6);
    const s = shearBox(box, 10, 384, 384)!;
    expect(s.x2 - s.x1).toBeGreaterThan(0.2);
  });
  it('tilts: no change at 0; the warp and its inverse agree', () => {
    const none = perspectiveBox(box, 0, 0, 384, 384)!;
    expect(none.x1).toBeCloseTo(0.4);
    const [fx, fy] = perspectivePoint(50, -30, 0.0005, 0.0005);
    const [bx, by] = perspectiveSource(fx, fy, 0.0005, 0.0005);
    expect(bx).toBeCloseTo(50, 5); expect(by).toBeCloseTo(-30, 5);
  });
  it('shifts and drops boxes that leave', () => {
    expect(shiftBox(box, 0.1)).toEqual({ x1: 0.5, y1: 0.5, x2: 0.7, y2: 0.7 });
    expect(shiftBox({ x1: 0.9, y1: 0.9, x2: 1, y2: 1 }, 0.5)).toBeNull();
  });
});

describe('detector steps', () => {
  it('is six numbered steps in order: data, review, recipe, train, compare, release', () => {
    expect(STEPS.map((s) => [s.n, s.href])).toEqual([[1, '/data'], [2, '/review'], [3, '/recipe'], [4, '/train'], [5, '/results'], [6, '/models']]);
  });
  it('finds the step of a page, and none for other paths', () => {
    expect(stepFor('/data')?.n).toBe(1);
    expect(stepFor('/review')?.n).toBe(2);
    expect(stepFor('/review/labels')?.n).toBe(2);
    expect(stepFor('/recipe')?.n).toBe(3);
    expect(stepFor('/train')?.n).toBe(4);
    expect(stepFor('/results')?.n).toBe(5);
    expect(stepFor('/models')?.n).toBe(6);
    expect(stepFor('/')).toBeNull();
    expect(stepFor('/disputes')).toBeNull();
  });
});

describe('the models', () => {
  it('offers YOLOv8, YOLO11 and YOLO26, Nano and Small', () => {
    expect(MODELS.map((m) => m.id)).toEqual(['yolov8n', 'yolo11n', 'yolov8s', 'yolo11s', 'yolo26n', 'yolo26s']);
    expect(isModelId('yolo11m')).toBe(false);
    expect(isModelId('yolov8s')).toBe(true);
  });
});

describe('weights per dataset for one run', () => {
  const recipe = { format: 1 as const, id: 'r', name: 'R', about: '', augment: {}, repeat: { 'malaysian-trash': 2, 'household-waste': 3 } };
  it('keeps the recipe when nothing is changed', () => {
    expect(withRepeat(recipe, undefined).repeat).toEqual({ 'malaysian-trash': 2, 'household-waste': 3 });
  });
  it('raises, lowers and switches off repeats for this run only', () => {
    expect(withRepeat(recipe, { 'malaysian-trash': 4, 'household-waste': 1, 'own-photos': 3 }).repeat).toEqual({ 'malaysian-trash': 4, 'own-photos': 3 });
    expect(recipe.repeat).toEqual({ 'malaysian-trash': 2, 'household-waste': 3 });
  });
  it('refuses a weight outside 1 to 5', () => {
    expect(() => withRepeat(recipe, { 'malaysian-trash': 9 })).toThrow(/1 to 5/);
  });
  it('gives every run of a group its own name', () => {
    const taken: string[] = [];
    for (const m of ['yolov8n', 'yolo11n'] as const) taken.push(runName(m, 100, taken));
    expect(taken).toEqual(['yolov8n-100ep-1', 'yolo11n-100ep-1']);
  });
});

describe('own photos', () => {
  const rgbWith = (item: [number, number, number] | null, w = 48, h = 64) => {
    const px = new Uint8Array(w * h * 3).fill(215); // light floor
    if (item) for (let y = 16; y < 48; y++) for (let x = 12; x < 36; x++) px.set(item, (y * w + x) * 3);
    return px;
  };
  it('describes the item against the floor, and finds photos of the same item alike', () => {
    const red1 = signature(rgbWith([200, 30, 30])), red2 = signature(rgbWith([210, 40, 20])), blue = signature(rgbWith([20, 40, 200]));
    expect(red1).toHaveLength(64);
    expect(red1.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 1);
    expect(similarity(red1, red2)).toBeGreaterThan(0.9);
    expect(similarity(red1, blue)).toBeLessThan(0.1);
    const t = 1_000_000;
    expect(looksLikeSameItem({ takenAt: t, sig: red1 }, { takenAt: t + 8_000, sig: red2 })).toBe(true);
    expect(looksLikeSameItem({ takenAt: t, sig: red1 }, { takenAt: t + 8_000, sig: blue })).toBe(false);
    expect(looksLikeSameItem({ takenAt: t, sig: red1 }, { takenAt: t + 600_000, sig: red2 })).toBe(false); // too long apart
    expect(looksLikeSameItem(undefined, { takenAt: t, sig: red2 })).toBe(false);
  });
  it('groups all photos again from their colours, oldest first', () => {
    const red = signature(rgbWith([200, 30, 30])), red2 = signature(rgbWith([205, 35, 25])), blue = signature(rgbWith([20, 40, 200]));
    const p = (stem: string, group: number, takenAt: number, sig: number[]) => ({ stem, group, takenAt, sig });
    const photos = [p('p0003', 9, 3000, blue), p('p0001', 9, 1000, red), p('p0002', 9, 2000, red2)];
    suggestItems(photos);
    expect(photos.map((x) => [x.stem, x.group])).toEqual([['p0003', 2], ['p0001', 1], ['p0002', 1]]);
  });
  it('names photos by order and zip names by group first', () => {
    expect(stemFor(42)).toBe('p0042');
    expect(packName(12, 'p0042')).toBe('g012_p0042');
  });
  it('splits and joins items when the person says so', () => {
    const p = (stem: string, group: number, takenAt: number) => ({ stem, group, takenAt });
    const photos = [p('p0001', 1, 10), p('p0002', 1, 20), p('p0003', 1, 30), p('p0004', 2, 40)];
    // p0003 starts a new item: it leaves item 1 (p0004 stays in item 2)
    setItemBreak(photos, 'p0003', true);
    expect(photos.map((x) => x.group)).toEqual([1, 1, 3, 2]);
    // p0004 is the same item as the one before it: item 2 joins item 3
    setItemBreak(photos, 'p0004', false);
    expect(photos.map((x) => x.group)).toEqual([1, 1, 3, 3]);
    expect(() => setItemBreak(photos, 'p0001', false)).toThrow(/first photo/);
    expect(() => setItemBreak(photos, 'nope', true)).toThrow(/No such photo/);
  });
  it('reads the capture time from a camera file name', () => {
    expect(takenAtFromName('IMG_20261122_135541.jpg')).toBe(new Date(2026, 10, 22, 13, 55, 41).getTime());
    expect(takenAtFromName('PXL_20261122_135541123.jpg')).toBe(new Date(2026, 10, 22, 13, 55, 41).getTime());
    expect(takenAtFromName('holiday.jpg')).toBeNull();
    expect(takenAtFromName('IMG_20261322_135541.jpg')).toBeNull();
  });
  it('accepts a sensible box only', () => {
    expect(isBox([0.1, 0.2, 0.6, 0.9])).toBe(true);
    expect(isBox([0.1, 0.2, 0.11, 0.9])).toBe(false);
    expect(isBox([0.1, 0.2, 1.5, 0.9])).toBe(false);
    expect(isBox('x')).toBe(false);
  });
  it('writes one YOLO line in the order of the classes', () => {
    expect(yoloLine('glass', [0.2, 0.3, 0.6, 0.9])).toBe('1 0.400000 0.600000 0.400000 0.600000');
    expect(yoloLine('general_waste', [0, 0, 1, 1])).toBe('5 0.500000 0.500000 1.000000 1.000000');
  });
  it('lists the shots of one item', () => {
    const p = (stem: string, group: number) => ({ stem, group, takenAt: null, source: 'own' as const, status: 'new' as const, by: null, items: [] });
    expect(groupMembers([p('p0001', 1), p('p0002', 1), p('p0003', 2)], 'p0002').map((x) => x.stem)).toEqual(['p0001', 'p0002']);
    expect(groupMembers([p('p0001', 1)], 'nope')).toEqual([]);
  });
  it('is one dataset the registry accepts for photos made here, tested by whole items', () => {
    const ds = JSON.parse(REGISTRY_TEXT).datasets.find((d: { id: string }) => d.id === 'snappick-photos');
    expect(ds.source.type).toBe('upload');
    expect(ds.test.groups).toBe(true);
    expect(() => parseRegistry(REGISTRY_TEXT)).not.toThrow();
  });
});

describe('own photos and comparison groups on this computer', () => {
  async function tmpLab() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-own-'));
    fs.writeFileSync(path.join(dir, 'datasets.json'), REGISTRY_TEXT);
    fs.mkdirSync(path.join(dir, 'baseline'), { recursive: true });
    fs.copyFileSync(path.resolve(__dirname, '../../../../../ml/baseline/baseline_training.ipynb'), path.join(dir, 'baseline', 'baseline_training.ipynb'));
    return dir;
  }

  it('moves photos through the inbox: import, label, approve, and packs only the approved ones', async () => {
    const sharp = (await import('sharp')).default;
    // A light floor with one coloured item on it: the same colour is the same item.
    const item = async (colour: string, w = 600, h = 800) =>
      sharp({ create: { width: w, height: h, channels: 3, background: '#d8d8d8' } })
        .composite([{ input: { create: { width: Math.round(w / 3), height: Math.round(h / 3), channels: 3, background: colour } }, left: Math.round(w / 3), top: Math.round(h / 3) }])
        .jpeg().toBuffer();
    const dir = await tmpLab();
    process.env.LAB_ML_DIR = dir;
    vi.resetModules(); // the data folder is read when the module loads
    const pool = await import('./server/pool');
    const uploads = await import('./server/uploads');
    const { datasetById } = await import('./server/data');
    const t0 = 1_700_000_000_000;
    const a = await pool.importOwnPhoto(await item('#c02020', 2000, 3000), t0);
    const b = await pool.importOwnPhoto(await item('#cc2828', 800, 600), t0 + 8_000);
    const c = await pool.importOwnPhoto(await item('#2030c0', 800, 600), t0 + 16_000);
    expect([a.stem, b.stem, c.stem]).toEqual(['p0001', 'p0002', 'p0003']);
    expect([a.group, b.group, c.group]).toEqual([1, 1, 2]);
    expect(pool.readPool().map((p) => [p.source, p.status])).toEqual([['own', 'new'], ['own', 'new'], ['own', 'new']]);
    // the stored photo is shrunk to 1024 px on its long side
    const stored = await sharp(path.join(dir, 'data', 'my-photos', 'images', 'p0001.jpg')).metadata();
    expect(Math.max(stored.width!, stored.height!)).toBe(1024);
    // a label makes the photo "labelled"; the class goes to every other shot of the item that has a box
    pool.saveLabel(b.stem, { cls: 'glass', box: [0.2, 0.2, 0.7, 0.8] }, false);
    pool.saveLabel(a.stem, { cls: 'glass', box: [0.1, 0.2, 0.6, 0.9] }, true);
    expect(pool.readPool().map((p) => [p.stem, p.status, p.by, p.items[0]?.cls])).toEqual([['p0001', 'labelled', 'me', 'glass'], ['p0002', 'labelled', 'me', 'glass'], ['p0003', 'new', null, undefined]]);
    expect(fs.readFileSync(path.join(dir, 'data', 'my-photos', 'labels', 'p0001.txt'), 'utf8')).toBe('1 0.350000 0.550000 0.500000 0.700000\n');
    expect(fs.existsSync(path.join(dir, 'data', 'my-photos', 'labels', 'p0003.txt'))).toBe(false); // no box yet
    expect(() => pool.saveLabel(a.stem, { box: [0.5, 0.5, 0.51, 0.9] }, false)).toThrow(/box must be/);
    expect(() => pool.saveLabel(a.stem, { cls: 'wood' }, false)).toThrow(/Unknown class/);
    expect(() => pool.saveLabel(c.stem, { status: 'approved' }, false)).toThrow(/Label the photo/);
    expect(() => pool.saveLabel(c.stem, { cls: 'glass' }, false)).toThrow(/draw a box/);
    // nothing is ready until a photo is approved
    const ds = datasetById('snappick-photos')!;
    expect(() => uploads.packDataset(ds)).toThrow(/no approved photos/);
    pool.saveLabel(a.stem, { status: 'approved' }, false);
    expect(pool.poolCounts()).toMatchObject({ total: 3, byStatus: { new: 1, labelled: 1, approved: 1, rejected: 0 }, boxes: { glass: 1 } });
    // editing an approved photo sends it back to the inbox
    pool.saveLabel(a.stem, { box: [0.1, 0.2, 0.7, 0.9] }, false);
    expect(pool.readPool()[0].status).toBe('labelled');
    expect(pool.approveWaiting({ by: 'ai' }).approved).toBe(0);
    expect(pool.approveWaiting({ source: 'own' }).approved).toBe(2);
    // the zip names photos group first, so a run keeps an item on one side of the test split
    const { zip, photos } = uploads.packDataset(ds);
    expect(photos).toBe(2);
    const { unzipSync } = await import('fflate');
    expect(Object.keys(unzipSync(zip)).sort()).toEqual(['images/g001_p0001.jpg', 'images/g001_p0002.jpg', 'labels/g001_p0001.txt', 'labels/g001_p0002.txt']);
    // a rejected photo is never packed and keeps no label file
    pool.saveLabel(b.stem, { status: 'rejected' }, false);
    expect(fs.existsSync(path.join(dir, 'data', 'my-photos', 'labels', 'p0002.txt'))).toBe(false);
    expect(uploads.packDataset(ds).photos).toBe(1);
    // the person says the third photo shows the same item as the second after all, then that it does not
    pool.saveLabel(c.stem, { newItem: false }, false);
    expect(pool.readPool().map((p) => p.group)).toEqual([1, 1, 1]);
    pool.saveLabel(c.stem, { newItem: true }, false);
    expect(pool.readPool().map((p) => p.group)).toEqual([1, 1, 2]);
    pool.deletePhoto(c.stem);
    expect(pool.readPool().map((p) => p.stem)).toEqual(['p0001', 'p0002']);
    // a whole folder, in the order of the times in the file names
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'cam-'));
    for (const [n, col] of [['IMG_20261122_135541.jpg', '#20a020'], ['IMG_20261122_135547.jpg', '#28a828'], ['IMG_20261122_140245.jpg', '#a020a0']]) fs.writeFileSync(path.join(folder, n), await item(col));
    fs.writeFileSync(path.join(folder, 'notes.txt'), 'x');
    expect(await pool.importOwnFolder(folder)).toEqual({ added: 3, failed: [] });
    expect(pool.readPool().slice(2).map((p) => [p.stem, p.group])).toEqual([['p0003', 2], ['p0004', 2], ['p0005', 3]]);
    await expect(pool.importOwnFolder('relative/path')).rejects.toThrow(/full path/);
    // the drop folder: photos put there are added once and moved to "added"
    const drop = pool.dropInfo();
    expect(drop.waiting).toBe(0);
    fs.writeFileSync(path.join(drop.folder, 'IMG_20261123_100000.jpg'), await item('#101010'));
    expect(pool.dropInfo().waiting).toBe(1);
    expect((await pool.importDropFolder()).added).toBe(1);
    expect(pool.dropInfo().waiting).toBe(0);
    expect(fs.readdirSync(path.join(dir, 'data', 'my-photos', 'added'))).toEqual(['IMG_20261123_100000.jpg']);
  });

  it('adds photos from the app to the inbox once, keeps their groups apart from ours and drops withdrawn ones', async () => {
    const sharp = (await import('sharp')).default;
    const dir = await tmpLab();
    process.env.LAB_ML_DIR = dir;
    vi.resetModules();
    const pool = await import('./server/pool');
    const jpeg = await sharp({ create: { width: 400, height: 400, channels: 3, background: '#808080' } }).jpeg().toBuffer();
    const items = [{ cls: 'plastic' as const, box: [0.1, 0.1, 0.5, 0.5] as [number, number, number, number] }, { cls: 'metal' as const, box: [0.5, 0.5, 0.9, 0.9] as [number, number, number, number] }];
    const x = pool.addAppPhoto(jpeg, items, 'scan-1', 1000);
    expect(pool.addAppPhoto(jpeg, items, 'scan-1', 1000).stem).toBe(x.stem); // the same scan is added once
    const y = pool.addAppPhoto(jpeg, items, 'scan-2', 2000);
    expect([x.stem, x.source, x.status, x.by, x.group]).toEqual(['a0001', 'app', 'labelled', 'app', 1_000_001]);
    expect(y.group).toBe(1_000_002);
    expect(pool.appRefs()).toEqual(new Set(['scan-1', 'scan-2']));
    expect(fs.readFileSync(path.join(dir, 'data', 'my-photos', 'labels', 'a0001.txt'), 'utf8').trim().split('\n')).toHaveLength(2);
    // a photo of ours does not take an app photo's group, and items of an app photo can be fixed one by one
    const own = await pool.importOwnPhoto(jpeg, 3000);
    expect(own.group).toBe(1);
    pool.saveLabel('a0001', { items: [{ cls: 'glass', box: items[0].box }, items[1]] }, false);
    expect(pool.readPool().find((p) => p.stem === 'a0001')!.items.map((i) => i.cls)).toEqual(['glass', 'metal']);
    expect(() => pool.saveLabel('a0001', { newItem: false }, false)).toThrow(/own item/);
    // the person stops sharing scan-2: its photo goes, scan-1 stays
    expect(pool.dropWithdrawn(new Set(['scan-1']))).toBe(1);
    expect(pool.readPool().map((p) => p.stem)).toEqual(['a0001', 'p0003']);
    // AI fills a photo with no label, but never overwrites one that has a label
    pool.applyAi(own.stem, { cls: 'paper', box: [0.2, 0.2, 0.8, 0.8], confidence: 0.9, at: 1 });
    expect(pool.readPool().find((p) => p.stem === own.stem)).toMatchObject({ status: 'labelled', by: 'ai', items: [{ cls: 'paper' }] });
    pool.applyAi('a0001', { cls: 'plastic', box: null, confidence: 0.5, at: 2 });
    expect(pool.readPool().find((p) => p.stem === 'a0001')!.items.map((i) => i.cls)).toEqual(['glass', 'metal']);
  });

  it('simultaneous imports keep every photo, a deleted app photo is not synced back, and only waiting shots follow a whole-group class', async () => {
    const sharp = (await import('sharp')).default;
    const dir = await tmpLab();
    process.env.LAB_ML_DIR = dir;
    vi.resetModules();
    const pool = await import('./server/pool');
    const jpeg = await sharp({ create: { width: 400, height: 400, channels: 3, background: '#808080' } }).jpeg().toBuffer();
    const added = await Promise.all([1, 2, 3, 4].map((i) => pool.importOwnPhoto(jpeg, i * 100_000)));
    expect(new Set(added.map((p) => p.stem)).size).toBe(4);
    expect(pool.readPool()).toHaveLength(4);
    // deleting an app photo remembers its scan, so the next sync skips it; it is forgotten when the person stops sharing
    const box = [0.1, 0.1, 0.5, 0.5] as [number, number, number, number];
    const x = pool.addAppPhoto(jpeg, [{ cls: 'plastic', box }], 'scan-x', 1);
    pool.deletePhoto(x.stem);
    expect(pool.readPool().some((p) => p.ref === 'scan-x')).toBe(false);
    expect(pool.appRefs().has('scan-x')).toBe(true);
    pool.dropWithdrawn(new Set());
    expect(pool.appRefs().has('scan-x')).toBe(false);
    // a class chosen for a whole item changes only shots that are still waiting
    const photos = pool.readPool();
    const [a, b, c] = photos.slice(0, 3).map((p) => p.stem);
    photos.slice(0, 3).forEach((p) => { p.group = 1; });
    fs.writeFileSync(path.join(dir, 'data', 'my-photos', 'photos.json'), JSON.stringify({ format: 2, photos }));
    pool.saveLabel(b, { items: [{ cls: 'glass', box }] }, false);
    pool.saveLabel(b, { status: 'approved' }, false);
    pool.saveLabel(c, { items: [{ cls: 'glass', box }] }, false);
    pool.saveLabel(a, { cls: 'metal', box }, true);
    const now = pool.readPool();
    expect(now.find((p) => p.stem === b)!.items[0].cls).toBe('glass'); // approved: left alone
    expect(now.find((p) => p.stem === c)!.items[0].cls).toBe('metal'); // waiting: follows
  });

  it('keeps a user\'s label edits with the photo and confirms or discards them when the photo is approved or rejected', async () => {
    const sharp = (await import('sharp')).default;
    const dir = await tmpLab();
    process.env.LAB_ML_DIR = dir;
    vi.resetModules();
    const pool = await import('./server/pool');
    const community = await import('./server/community');
    const jpeg = await sharp({ create: { width: 400, height: 400, channels: 3, background: '#808080' } }).jpeg().toBuffer();
    const box = (x: number): [number, number, number, number] => [x, 0.1, x + 0.3, 0.5];
    // the user changed one label (detection d1) and removed another item (d2)
    pool.addAppPhoto(jpeg, [{ cls: 'glass', box: box(0.1), det: 'd1' }], 'scan-9', 1, [
      { id: 'f1', type: 'change_label', det: 'd1', from: 'plastic', to: 'glass' },
      { id: 'f2', type: 'remove', det: 'd2', from: 'metal', to: null },
    ], [{ cls: 'metal', box: box(0.6), det: 'd2' }]);
    const photo = pool.readPool()[0];
    expect(photo.status).toBe('labelled');
    expect(photo.edits).toHaveLength(2);
    const calls: [string, Record<string, unknown>][] = [];
    const fake = { from: () => ({ update: (patch: Record<string, unknown>) => ({ eq: (_c: string, id: string) => { calls.push([id, patch]); return Promise.resolve({ error: null }); } }) }) };
    // approving: the label stays as the admin left it; the removal stays a removal
    await community.resolveEdits(fake as never, photo, true);
    expect(calls.map(([id, p]) => [id, p.feedback_type, p.corrected_app_class])).toEqual([['f1', 'change_label', 'glass'], ['f2', undefined, undefined]]);
    expect(calls.every(([, p]) => typeof p.collector_verified_at === 'string')).toBe(true);
    // putting the removed item back makes approving restore it
    pool.saveLabel(photo.stem, { putBack: 0 }, false);
    const back = pool.readPool()[0];
    expect(back.items.map((i) => i.cls)).toEqual(['glass', 'metal']);
    expect(back.removed).toEqual([]);
    calls.length = 0;
    await community.resolveEdits(fake as never, back, true);
    expect(calls[1]).toMatchObject(['f2', { feedback_type: 'change_label', corrected_app_class: 'metal' }]);
    // rejecting discards every edit
    calls.length = 0;
    await community.resolveEdits(fake as never, back, false);
    expect(calls.map(([id, p]) => [id, p.feedback_type])).toEqual([['f1', 'discarded'], ['f2', 'discarded']]);
    pool.clearEdits(photo.stem);
    expect(pool.readPool()[0].edits).toBeUndefined();
    expect(() => pool.saveLabel(photo.stem, { putBack: 3 }, false)).toThrow(/No such removed/);
  });

  it('two overlapping refreshes send a waiting run to Kaggle only once', async () => {
    const dir = await tmpLab();
    process.env.LAB_ML_DIR = dir;
    process.env.KAGGLE_USERNAME = 'tester';
    process.env.KAGGLE_KEY = 'KGAT_test';
    vi.resetModules();
    const pushed: string[] = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/kernels/push')) { await new Promise((r) => setTimeout(r, 20)); pushed.push(JSON.parse(String(init?.body)).text); return new Response('{}'); }
      if (url.includes('/kernels/status')) { await new Promise((r) => setTimeout(r, 5)); return new Response(JSON.stringify({ status: 'KernelWorkerStatus.ERROR', failureMessage: 'boom' })); }
      if (url.includes('/kernels/list')) return new Response(JSON.stringify([{ ref: 'tester/snappick-baseline', lastRunTime: new Date(Date.now() + 60_000).toISOString() }]));
      throw new Error(`unexpected request ${url}`);
    }) as typeof fetch;
    try {
      const runs = await import('./server/runs');
      await runs.startGroup(['yolov8n', 'yolo11n'], 100, ['bower-waste']);
      expect(pushed).toHaveLength(1);
      await Promise.all([runs.refreshRuns(), runs.refreshRuns()]);
      // First refresh: run 1 failed, run 2 pushed. Second (after it): run 2 failed, nothing left waiting. Without the lock run 2 was pushed twice.
      expect(pushed).toHaveLength(2);
      expect(runs.readRuns().map((r) => r.state)).toEqual(['failed', 'failed']);
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it('starts several models on identical settings and starts the next one when the one before ends', async () => {
    const dir = await tmpLab();
    process.env.LAB_ML_DIR = dir;
    process.env.KAGGLE_USERNAME = 'tester';
    process.env.KAGGLE_KEY = 'KGAT_test';
    vi.resetModules();
    const pushed: string[] = [];
    const realFetch = globalThis.fetch;
    let status = 'RUNNING';
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/kernels/push')) { pushed.push(JSON.parse(String(init?.body)).text); return new Response('{}'); }
      if (url.includes('/kernels/status')) return new Response(JSON.stringify({ status: status === 'RUNNING' ? 'KernelWorkerStatus.RUNNING' : 'KernelWorkerStatus.ERROR', failureMessage: status === 'RUNNING' ? '' : 'boom' }));
      if (url.includes('/kernels/list')) return new Response(JSON.stringify([{ ref: 'tester/snappick-baseline', lastRunTime: new Date(Date.now() + 60_000).toISOString() }]));
      throw new Error(`unexpected request ${url}`);
    }) as typeof fetch;
    try {
      const runs = await import('./server/runs');
      const group = await runs.startGroup(['yolov8n', 'yolo11n', 'yolov8s', 'yolo11s'], 100, ['garbage-classification-subset', 'bower-waste'], { repeat: { 'bower-waste': 2 } });
      expect(group.map((r) => r.model)).toEqual(['yolov8n', 'yolo11n', 'yolov8s', 'yolo11s']);
      expect(group.map((r) => r.state)).toEqual(['queued', 'waiting', 'waiting', 'waiting']);
      expect(new Set(group.map((r) => r.group)).size).toBe(1);
      expect(group.map((r) => r.name)).toEqual(['yolov8n-100ep-1', 'yolo11n-100ep-1', 'yolov8s-100ep-1', 'yolo11s-100ep-1']);
      expect(fs.readdirSync(path.join(dir, 'data', 'lab-queue')).sort()).toEqual(['yolo11n-100ep-1.ipynb', 'yolo11s-100ep-1.ipynb', 'yolov8s-100ep-1.ipynb']);
      await expect(runs.startRun('yolo11s', 100, ['bower-waste'])).rejects.toThrow(/still going or waiting/);
      // The notebooks differ only in the model and the run name.
      const settings = (text: string) => JSON.stringify(JSON.parse(text).cells.find((c: { source: string[] }) => c.source.join('').includes('# LAB-CONFIG')).source.join('').split('\n').filter((l: string) => !/^(EXPERIMENT|ARCHITECTURE) =/.test(l)));
      const queued = group.slice(1).map((r) => fs.readFileSync(path.join(dir, 'data', 'lab-queue', `${r.name}.ipynb`), 'utf8'));
      expect(new Set([pushed[0], ...queued].map(settings)).size).toBe(1);
      expect(settings(pushed[0])).toContain('bower-waste\\":2');
      // Nothing changes while the first one trains.
      await runs.refreshRuns();
      expect(runs.readRuns().filter((r) => r.state === 'waiting')).toHaveLength(3);
      // When it ends (here: fails), the next one goes to Kaggle.
      status = 'ERROR';
      await runs.refreshRuns();
      const after = runs.readRuns();
      expect(after.find((r) => r.name === 'yolov8n-100ep-1')?.state).toBe('failed');
      expect(after.find((r) => r.name === 'yolo11n-100ep-1')?.state).toBe('queued');
      expect(pushed).toHaveLength(2);
      // A waiting run can be taken out of the line, and its saved notebook goes with it.
      runs.cancelWaitingRun('yolo11s-100ep-1');
      expect(runs.readRuns().find((r) => r.name === 'yolo11s-100ep-1')).toMatchObject({ state: 'failed', detail: 'Cancelled' });
      expect(fs.existsSync(path.join(dir, 'data', 'lab-queue', 'yolo11s-100ep-1.ipynb'))).toBe(false);
      expect(() => runs.cancelWaitingRun('yolo11n-100ep-1')).toThrow(/not waiting/);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
