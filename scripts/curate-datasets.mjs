// Builds the curated training sources for the 6-label model (docs/DATASETS.md), from raw downloads in
// ml/data/_incoming and the Garbage Classification photos in ml/data/garbage-classification.
//
//   node scripts/curate-datasets.mjs     (from the repository root; needs sharp, which the admin app installs)
//
// Every output is a YOLO folder: ml/data/public/<id>/images/*.jpg and ml/data/public/<id>/labels/*.txt, with the SOURCE's own class
// ids. The id -> SnapPick label mapping lives in ml/datasets.json (classIds), not here. What this tool does:
//   - keeps one copy of each photo (Roboflow exports repeat a photo with augmented copies; those would leak between
//     training and test photos),
//   - leaves out photos that contain a class that cannot be mapped (hazards, electronics, ambiguous cups),
//   - samples a balanced, capped set so training stays short (see CAPS below).
// It is deterministic (fixed seed) and prints the counts that go into datasets.json "listed".
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const sharp = require(path.join(here, '..', 'apps', 'admin', 'node_modules', 'sharp'));
const ML = path.resolve(here, '..', 'ml');
const IN = path.join(ML, 'data', '_incoming');
const SEED = 42;
const rng = (() => { let s = SEED; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const shuffle = (a) => { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
const mk = (d) => fs.mkdirSync(d, { recursive: true });
const rd = (p) => fs.readFileSync(p, 'utf8');

const readBoxes = (p) => (fs.existsSync(p) ? rd(p).split(/\r?\n/).map((l) => l.trim().split(/\s+/)).filter((v) => v.length >= 5 && /^\d+$/.test(v[0])) : []);

/** Roboflow copies: the copy with the fewest black corner patches (a rotated copy has black wedges). */
async function darkCorners(file) {
  const { data, info } = await sharp(file).resize(64, 64, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = (x, y) => { const i = (y * info.width + x) * 3; return data[i] + data[i + 1] + data[i + 2]; };
  let n = 0;
  for (const [x, y] of [[0, 0], [63, 0], [0, 63], [63, 63]]) if (px(x, y) < 24) n++;
  return n;
}

async function roboflowPhotos(dir) {
  const groups = new Map();
  for (const split of ['train', 'valid', 'test']) {
    const imgDir = path.join(dir, split, 'images');
    if (!fs.existsSync(imgDir)) continue;
    for (const f of fs.readdirSync(imgDir)) {
      const key = f.split('.rf.')[0];
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ img: path.join(imgDir, f), label: path.join(dir, split, 'labels', f.replace(/\.[^.]+$/, '.txt')), name: f });
    }
  }
  const out = [];
  for (const [key, copies] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    let best = copies[0];
    if (copies.length > 1) {
      let bestDark = 99;
      for (const c of copies) { const d = await darkCorners(c.img); if (d < bestDark) { bestDark = d; best = c; } }
    }
    out.push({ key, img: best.img, boxes: readBoxes(best.label), copies: copies.length });
  }
  return out;
}

async function writeSource(id, photos, { resize } = {}) {
  const root = path.join(ML, 'data', 'public', id);
  fs.rmSync(root, { recursive: true, force: true });
  mk(path.join(root, 'images')); mk(path.join(root, 'labels'));
  for (const p of photos) {
    const stem = p.stem;
    if (p.crop) await sharp(p.img).extract(p.crop).resize(512, 512, { fit: 'fill' }).jpeg({ quality: 90 }).toFile(path.join(root, 'images', stem + '.jpg'));
    else if (resize) await sharp(p.img).rotate().resize(resize, resize, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toFile(path.join(root, 'images', stem + '.jpg'));
    else fs.copyFileSync(p.img, path.join(root, 'images', stem + path.extname(p.img).toLowerCase()));
    fs.writeFileSync(path.join(root, 'labels', stem + '.txt'), p.boxes.map((v) => v.slice(0, 5).join(' ')).join('\n') + '\n');
  }
  const perId = {};
  for (const p of photos) for (const v of p.boxes) perId[v[0]] = (perId[v[0]] || 0) + 1;
  return { id, photos: photos.length, boxesBySourceClass: perId };
}

const report = [];

// ---- Real-World Waste 5-class (Roboflow): glass, metal, organic, paper, plastic. All unique photos, kept as they are.
{
  const all = await roboflowPhotos(path.join(IN, 'real-world-5class'));
  const photos = all.filter((p) => p.boxes.length > 0).map((p) => ({ ...p, stem: 'rw_' + p.key.replace(/[^A-Za-z0-9_-]/g, '_') }));
  report.push({ ...(await writeSource('real-world-waste', photos)), sourceFiles: all.reduce((n, p) => n + p.copies, 0), uniquePhotos: all.length });
}

// ---- Household Waste (Roboflow): classes ids 0 egg shell, 1 glass, 2 cup (ambiguous: photos left out), 3 bag, 4 bottle,
// 5 cutlery, 6 detergent bottle, 7 food container, 8 straw. Dense piles: every item boxed.
{
  const all = await roboflowPhotos(path.join(IN, 'household-waste'));
  const photos = all.filter((p) => p.boxes.length > 0 && !p.boxes.some((v) => v[0] === '2')).map((p) => ({ ...p, stem: 'hw_' + p.key.replace(/[^A-Za-z0-9_-]/g, '_') }));
  report.push({ ...(await writeSource('household-waste', photos, { resize: 640 })), sourceFiles: all.reduce((n, p) => n + p.copies, 0), uniquePhotos: all.length, leftOutForCups: all.length - photos.length });
}

// ---- MRS (ModelScope YizheDev/trash_detection). Class ids were read from the photos (the dataset has no names file):
// 0 hazardous (batteries, medicine) and 4 metal+electronics (cables, plugs, cans) cannot be mapped: photos with them are left out.
// 1 kitchen waste, 2 glass, 3 textiles, 5 wood and bamboo, 6 shoes and bags, 7 plastic, 8 residual (dirty dishes, ceramics), 9 paper.
{
  const MRS = path.join(IN, 'mrs');
  const images = new Map();
  for (let i = 1; i <= 8; i++) for (const f of fs.readdirSync(`${MRS}/_images${i}/images${i}`)) images.set(f.replace(/\.[^.]+$/, ''), `${MRS}/_images${i}/images${i}/${f}`);
  const TARGET = { 1: 'food', 2: 'glass', 3: 'general', 5: 'general', 6: 'general', 7: 'plastic', 8: 'general', 9: 'paper' };
  const CAP = { food: 300, glass: 260, plastic: 300, paper: 260, general: 340 };
  const GENERAL_SUB = { 3: 70, 5: 90, 6: 70, 8: 110 }; // keep clothing and shoes few, so they do not become "general waste" in every scene
  const pool = {};
  for (const f of fs.readdirSync(`${MRS}/_label/image`)) {
    const id = f.replace('.txt', '');
    if (!images.has(id)) continue;
    const boxes = readBoxes(`${MRS}/_label/image/${f}`);
    if (!boxes.length || boxes.some((v) => v[0] === '0' || v[0] === '4' || !TARGET[v[0]])) continue;
    const m = await sharp(images.get(id)).metadata();
    const side = Math.min(m.width, m.height), left = Math.floor((m.width - side) / 2), top = Math.floor((m.height - side) / 2);
    // Boxes are cut to the centre square like the app's crop. A photo is left out when any of its boxes would be mostly cut off
    // (a box that loses its item but stays unboxed would teach the model to ignore it).
    const cut = [];
    let lost = false;
    for (const v of boxes) {
      const [c, cx, cy, w, h] = [v[0], +v[1] * m.width, +v[2] * m.height, +v[3] * m.width, +v[4] * m.height];
      const x1 = Math.max(cx - w / 2, left), y1 = Math.max(cy - h / 2, top), x2 = Math.min(cx + w / 2, left + side), y2 = Math.min(cy + h / 2, top + side);
      if (x2 - x1 < 4 || y2 - y1 < 4 || (x2 - x1) * (y2 - y1) < 0.5 * w * h || Math.max(x2 - x1, y2 - y1) / side * 384 < 12) { lost = true; break; }
      cut.push([c, ((x1 + x2) / 2 - left) / side, ((y1 + y2) / 2 - top) / side, (x2 - x1) / side, (y2 - y1) / side].map((x) => (typeof x === 'number' ? +x.toFixed(6) : x)));
    }
    if (lost) continue;
    const kinds = new Set(boxes.map((v) => TARGET[v[0]]));
    if (kinds.size > 1) continue; // one kind per photo keeps the label decisions simple
    const kind = [...kinds][0];
    const sub = kind === 'general' ? boxes[0][0] : kind;
    (pool[kind] = pool[kind] || {})[sub] = (pool[kind][sub] || []).concat({ stem: 'mrs_' + id, img: images.get(id), boxes: cut, crop: { left, top, width: side, height: side } });
  }
  const chosen = [];
  for (const [kind, subs] of Object.entries(pool)) {
    if (kind === 'general') { for (const [cid, list] of Object.entries(subs)) chosen.push(...shuffle(list).slice(0, GENERAL_SUB[cid])); continue; }
    // prefer photos with several boxes (more like a busy scene), then fill with the rest
    const list = subs[kind];
    const multi = shuffle(list.filter((p) => p.boxes.length > 1)), single = shuffle(list.filter((p) => p.boxes.length === 1));
    chosen.push(...[...multi, ...single].slice(0, CAP[kind]));
  }
  report.push({ ...(await writeSource('mrs-waste', chosen)), poolBeforeSampling: Object.fromEntries(Object.entries(pool).map(([k, v]) => [k, Object.values(v).reduce((n, l) => n + l.length, 0)])) });
}

// ---- Garbage Classification subset: same folder layout as the original (<class>/images, <class>/labels), so the
// existing relabel decisions keep their photo and box refs. A balanced sample of the photos you did not drop.
{
  const SRC = path.join(ML, 'data', 'garbage-classification');
  const rel = JSON.parse(rd(path.join(ML, 'relabels', 'garbage-classification.json')));
  const PER = { metal: 600, trash: 400, glass: 330, paper: 170, cardboard: 170, plastic: 330, biological: 330 };
  const root = path.join(ML, 'data', 'public', 'garbage-classification-subset');
  fs.rmSync(root, { recursive: true, force: true });
  const kept = {};
  let total = 0;
  for (const [cls, n] of Object.entries(PER)) {
    const imgDir = path.join(SRC, cls, 'images');
    const files = shuffle(fs.readdirSync(imgDir).filter((f) => /\.(jpe?g|png)$/i.test(f)).filter((f) => rel.photos[`${cls}/images/${f}`] !== 'drop')).slice(0, n);
    mk(path.join(root, cls, 'images')); mk(path.join(root, cls, 'labels'));
    for (const f of files) {
      fs.copyFileSync(path.join(imgDir, f), path.join(root, cls, 'images', f));
      const lbl = path.join(SRC, cls, 'labels', f.replace(/\.[^.]+$/, '.txt'));
      if (fs.existsSync(lbl)) fs.copyFileSync(lbl, path.join(root, cls, 'labels', f.replace(/\.[^.]+$/, '.txt')));
    }
    kept[cls] = files.length; total += files.length;
  }
  report.push({ id: 'garbage-classification-subset', photos: total, byFolder: kept });
}

fs.writeFileSync(path.join(ML, 'data', 'curation-report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
