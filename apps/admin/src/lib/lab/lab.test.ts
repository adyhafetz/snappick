import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { Run } from './server/runs';
import { addedBoxes, addedBoxRef, emptyRelabels, isValidDecision, parseBoxDecision, parseRelabels } from './relabels';
import { parseRegistry, type DatasetEntry } from './datasets';
import { commonFingerprint, commonPublicFingerprint, parseExperiment, sortExperiments, testPhotosOf } from './experiments';
import { FINAL_SETUP, retrainDatasets, retrainName } from './final-setup';

import { DEFAULT_AUGMENT, STANDARD_PIPELINE } from './pipeline';
import { publicTestFingerprint, testSetFingerprint } from './test-set';
import { buildRunNotebook, configCell } from './notebook';
import { STEPS, stepFor } from './steps';
import { groupMembers, isBox, looksLikeSameItem, packName, setItemBreak, signature, similarity, stemFor, takenAtFromName, yoloLine } from './own-photos';

const REGISTRY_TEXT = fs.readFileSync(path.resolve(__dirname, '../../../../../ml/datasets.json'), 'utf8');
const REGISTRY = parseRegistry(REGISTRY_TEXT);
const MALAY = REGISTRY.find((d) => d.id === 'malaysian-trash')!;
const GARBAGE = REGISTRY.find((d) => d.id === 'garbage-classification-subset')!;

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
  it('parses a relabel file and refuses a decision it does not understand', () => {
    const r = parseRelabels('{"format":1,"photos":{"b.jpg":"drop"},"boxes":{"x#10":"food_waste","x#2":"delete"}}', 't');
    expect(r.boxes).toEqual({ 'x#10': 'food_waste', 'x#2': 'delete' });
    expect(() => parseRelabels('{"format":1,"boxes":{"x#1":"cardbord"}}', 't')).toThrow(/x#1/);
    expect(isValidDecision('photos', 'cardboard')).toBe(false);
    expect(emptyRelabels().boxes).toEqual({});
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
  });
  it('keeps added boxes in order and needs a class and a box for them', () => {
    const rel = parseRelabels('{"format":1,"photos":{},"boxes":{"p.jpg#+2":"metal@0.2,0.2,0.4,0.4","p.jpg#+1":"glass@0.5,0.5,0.9,0.9","p.jpg#3":"@0.1,0.1,0.6,0.6"}}', 't');
    expect(addedBoxes(rel, 'p.jpg').map((a) => [a.ref, a.cls])).toEqual([['p.jpg#+1', 'glass'], ['p.jpg#+2', 'metal']]);
    expect(addedBoxes(rel, 'none.jpg')).toEqual([]);
    expect(() => parseRelabels('{"format":1,"boxes":{"p.jpg#+1":"glass"}}', 't')).toThrow('p.jpg#+1');
    expect(() => parseRelabels('{"format":1,"boxes":{"p.jpg#+1":"@0.1,0.1,0.5,0.5"}}', 't')).toThrow('p.jpg#+1');
    expect(isValidDecision('boxes', '@0.1,0.1,0.5,0.5', 'p.jpg#3')).toBe(true);
    expect(isValidDecision('boxes', 'glass', addedBoxRef('p.jpg', 1))).toBe(false);
  });
});

describe('the locked training setup', () => {
  it('names retrains by a free number', () => {
    expect(retrainName([])).toBe('yolo26s-retrain-1');
    expect(retrainName(['yolo26s-retrain-1', 'yolo26s-100ep-1', 'yolo26s-retrain-2'])).toBe('yolo26s-retrain-3');
  });
  it('adds the SnapPick photos to the six public datasets only when some are approved', () => {
    expect(retrainDatasets(0)).toEqual(FINAL_SETUP.publicDatasets);
    expect(retrainDatasets(5)).toEqual([...FINAL_SETUP.publicDatasets, 'snappick-photos']);
  });
  it('has the standard recipe: the Ultralytics defaults the study used, no repeated datasets', () => {
    expect(STANDARD_PIPELINE).toMatchObject({ id: 'standard', repeat: {}, augment: DEFAULT_AUGMENT });
    expect(DEFAULT_AUGMENT).toMatchObject({ fliplr: 0.5, hsv_h: 0.015, hsv_s: 0.7, hsv_v: 0.4, scale: 0.5, translate: 0.1, mosaic: 1, close_mosaic: 10, mixup: 0 });
  });
  it('writes the settings into the notebook cell: model, size, seed, recipe, repeats', () => {
    const template = JSON.stringify({ cells: [{ cell_type: 'code', source: ['# LAB-CONFIG'] }] });
    const cell = JSON.parse(buildRunNotebook(template, { experiment: 'yolo26s-retrain-1', model: 'yolo26s', epochs: 100, imgsz: 384, datasets: [GARBAGE, MALAY], relabels: {} })).cells[0].source.join('');
    expect(cell).toContain('ARCHITECTURE = "yolo26s"');
    expect(cell).toContain('EPOCHS = 100');
    expect(cell).toContain('IMGSZ = 384');
    expect(cell).toContain('SEED = 42');
    expect(cell).toContain('RECIPE = "standard"');
    expect(cell).toContain('"fliplr":0.5');
    expect(cell).toContain('REPEAT = json.loads(r"""{}""")');
  });
  it('fills the notebook settings cell with the choices and decisions', () => {
    const template = JSON.stringify({ cells: [{ cell_type: 'markdown', source: ['x'] }, { cell_type: 'code', source: ['# LAB-CONFIG: defaults\n', 'EXPERIMENT = "x"'] }] });
    const rel = { 'malaysian-trash': { format: 1 as const, photos: {}, boxes: { 'train/10': 'general_waste' } } };
    const nb = JSON.parse(buildRunNotebook(template, { experiment: 'yolo26s-retrain-1', model: 'yolo26s', epochs: 100, datasets: [GARBAGE, MALAY], relabels: rel }));
    const src = nb.cells[1].source.join('');
    expect(src).toContain('EXPERIMENT = "yolo26s-retrain-1"');
    expect(src).toContain('"train/10":"general_waste"');
    expect(src).toContain('"garbage-classification-subset":{"format":1,"photos":{},"boxes":{}}');
    expect(() => configCell({ experiment: 'Bad Name', model: 'yolo26s', epochs: 100, datasets: [], relabels: {} })).toThrow(/Run names/);
    expect(() => buildRunNotebook(JSON.stringify({ cells: [] }), { experiment: 'a', model: 'b', epochs: 1, datasets: [], relabels: {} })).toThrow(/LAB-CONFIG/);
    expect(src).toContain('OUT = Path("/kaggle/working")');
    expect(nb.metadata?.accelerator).toBeUndefined();
  });
});

describe('detector steps', () => {
  it('is six numbered steps in order: photos, review, recipe, train, compare, release', () => {
    expect(STEPS.map((s) => [s.n, s.href])).toEqual([[1, '/data'], [2, '/review'], [3, '/recipe'], [4, '/train'], [5, '/results'], [6, '/models']]);
  });
  it('finds the step of a page, and none for other paths', () => {
    expect(stepFor('/data')?.n).toBe(1);
    expect(stepFor('/review')?.n).toBe(2);
    expect(stepFor('/train')?.n).toBe(4);
    expect(stepFor('/results')?.n).toBe(5);
    expect(stepFor('/models')?.n).toBe(6);
    expect(stepFor('/recipe')?.n).toBe(3);
    expect(stepFor('/')).toBeNull();
    expect(stepFor('/disputes')).toBeNull();
  });
});

describe('results', () => {
  const run = (name: string, first: number, all: number, fp = 'f1', extra: Record<string, unknown> = {}) => parseExperiment(`${name}.json`, JSON.stringify({
    format: 2, experiment: name, map50: all, datasets: [{ id: 'garbage-classification-subset', name: 'G' }], map50_by_dataset: { 'garbage-classification-subset': first }, test_set_fingerprint: fp, ...extra,
  }));
  it('ranks by the first dataset and spots runs tested on other photos', () => {
    const rows = sortExperiments([run('a', 0.85, 0.8), run('b', 0.9, 0.7), run('c', 0.85, 0.82, 'f2')]);
    expect(rows.map((r) => r.result?.experiment)).toEqual(['b', 'c', 'a']);
    expect(commonFingerprint(rows)).toBe('f1');
    expect(parseExperiment('x.json', '{"format":1,"map50":1}').error).toMatch(/current notebook/);
  });
  it('keeps the phone speed of a run when the file has it', () => {
    const phone = { device: 'M', delegate: 'CPU', threads: 4, input: '384x384', method: 'm', ms_best: 182, ms_worst: 182, measured_at: '2026-11-25' };
    expect(run('a', 0.8, 0.8, 'f1', { phone }).result?.phone?.ms_best).toBe(182);
  });
  it('tells a retrain (which also tests on SnapPick photos) from a run on other photos', () => {
    const common = { full: 'f1', public: 'p1' };
    expect(testPhotosOf('f1', 'p1', common)).toBe('same');
    expect(testPhotosOf('f9', 'p1', common)).toBe('public-same');
    expect(testPhotosOf('f9', 'p9', common)).toBe('other');
    expect(testPhotosOf('f9', null, common)).toBe('other');
    expect(commonPublicFingerprint(['p1', null, 'p2', 'p1'])).toBe('p1');
  });
  it('fingerprints the public test photos alone, as the notebook does', () => {
    const study = ['garbage-classification-subset:a.jpg', 'malaysian-trash:valid/1', 'bower-waste:b.jpg'];
    expect(testSetFingerprint(study)).toMatch(/^[0-9a-f]{16}$/);
    expect(testSetFingerprint([...study].reverse())).toBe(testSetFingerprint(study));
    // A retrain's list also holds SnapPick photos; leaving them out gives the study's fingerprint again.
    const retrain = [...study, 'snappick-photos:images/x.jpg', 'snappick-photos:images/y.jpg'].join('\n');
    expect(publicTestFingerprint(retrain + '\n')).toBe(testSetFingerprint(study));
    expect(publicTestFingerprint(study.join('\n'))).toBe(testSetFingerprint(study));
  });
});

describe('files on this computer', () => {
  it('reads label decisions per dataset, refuses unknown datasets and paths outside a folder, and files run outputs', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-'));
    fs.writeFileSync(path.join(dir, 'datasets.json'), REGISTRY_TEXT);
    fs.mkdirSync(path.join(dir, 'relabels'));
    fs.writeFileSync(path.join(dir, 'relabels', 'malaysian-trash.json'), '{"format":1,"photos":{"train/2":"drop"},"boxes":{"train/10":"general_waste"}}');
    process.env.LAB_ML_DIR = dir;
    vi.resetModules();
    const data = await import('./server/data');
    const runs = await import('./server/runs');
    expect(data.insideRoot(dir, '../escape.txt')).toBeNull();
    expect(data.readRelabels('malaysian-trash')).toEqual({ format: 1, photos: { 'train/2': 'drop' }, boxes: { 'train/10': 'general_waste' } });
    expect(data.readRelabels('bower-waste')).toEqual({ format: 1, photos: {}, boxes: {} });
    expect(() => data.readRelabels('../etc')).toThrow(/Unknown dataset/);
    const n = 'yolo26s-retrain-1';
    expect(runs.outputTarget(n, `${n}.json`)).toEqual([path.join(dir, 'baseline', 'experiments', `${n}.json`), path.join(dir, 'data', 'models', n, `${n}.json`)]);
    expect(runs.outputTarget(n, 'label_check/label_check.csv')).toEqual([path.join(dir, 'data', 'models', n, 'label_check.csv')]);
    expect(runs.outputTarget(n, '../../evil.json')).toEqual([]);
    expect(runs.outputTarget(n, 'other-run.json')).toEqual([]);
    expect(runs.readRuns()).toEqual([]);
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

describe('own photos and training runs on this computer', () => {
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

  function fakeKaggle(pushed: string[], status: () => string) {
    return (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/kernels/push')) { await new Promise((r) => setTimeout(r, 20)); pushed.push(JSON.parse(String(init?.body)).text); return new Response('{}'); }
      if (url.includes('/kernels/status')) { await new Promise((r) => setTimeout(r, 5)); return new Response(JSON.stringify({ status: status() === 'RUNNING' ? 'KernelWorkerStatus.RUNNING' : 'KernelWorkerStatus.ERROR', failureMessage: status() === 'RUNNING' ? '' : 'boom' })); }
      if (url.includes('/kernels/list')) return new Response(JSON.stringify([{ ref: 'tester/snappick-baseline', lastRunTime: new Date(Date.now() + 60_000).toISOString() }]));
      throw new Error(`unexpected request ${url}`);
    }) as typeof fetch;
  }

  it('retrains with the locked setup, refuses a second run at once and names the next retrain', async () => {
    const dir = await tmpLab();
    process.env.LAB_ML_DIR = dir;
    process.env.KAGGLE_USERNAME = 'tester';
    process.env.KAGGLE_KEY = 'KGAT_test';
    vi.resetModules();
    const pushed: string[] = [];
    const realFetch = globalThis.fetch;
    let status = 'RUNNING';
    globalThis.fetch = fakeKaggle(pushed, () => status);
    try {
      const runs = await import('./server/runs');
      const ids = ['garbage-classification-subset', 'bower-waste'];
      const run = await runs.startRetrain(ids);
      expect(run).toMatchObject({ name: 'yolo26s-retrain-1', model: 'yolo26s', epochs: 100, imgsz: 384, recipe: 'standard', state: 'queued' });
      expect(run.datasets).toEqual(ids);
      const cell: string = JSON.parse(pushed[0]).cells.find((c: { source: string[] }) => c.source.join('').includes('# LAB-CONFIG')).source.join('');
      expect(cell).toContain('EXPERIMENT = "yolo26s-retrain-1"');
      expect(cell).toContain('ARCHITECTURE = "yolo26s"');
      expect(cell).toContain('EPOCHS = 100');
      expect(cell).toContain('SEED = 42');
      expect(cell).toContain('REPEAT = json.loads(r"""{}""")');
      await expect(runs.startRetrain(ids)).rejects.toThrow(/still going/);
      // When it ends (here: fails) a new retrain gets the next number.
      status = 'ERROR';
      await runs.refreshRuns();
      expect(runs.readRuns()[0].state).toBe('failed');
      expect((await runs.startRetrain(ids)).name).toBe('yolo26s-retrain-2');
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});

describe('a finished run whose results cannot be downloaded', () => {
  const run = (): Run => ({ name: 'yolo26s-retrain-1', model: 'yolo26s', epochs: 100, datasets: [], startedAt: 0, state: 'complete', detail: null, fetched: false });

  it('is tried again after a network problem and fails only when it keeps failing', async () => {
    const { afterFetchError, FETCH_ATTEMPTS } = await import('./server/runs');
    const r = run();
    afterFetchError(r, new Error('fetch failed'));
    expect(r.state).toBe('complete');
    expect(r.detail).toContain('trying again');
    for (let i = 1; i < FETCH_ATTEMPTS; i++) afterFetchError(r, new Error('fetch failed'));
    expect(r.state).toBe('failed');
  });
});
