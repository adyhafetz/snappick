import sharp from 'sharp';
import { isWasteClass } from '../classes';
import { boxRef } from '../coco';
import type { DatasetEntry } from '../datasets';
import { DEFAULT_AUGMENT, type Augment } from '../pipeline';
import {
  centreSquare, CLASS_COLORS, clipBox, flipBox, flipBoxVertical, GROUPS, LETTERBOX_GREY, letterbox, mosaicBox, MODEL_INPUT, perspectiveBox,
  perspectiveSource, relativeToFrame, rotateBox, shearBox, shearPoint, shiftBox, stepsFor, zoomBox, type LabelBox, type Step,
} from '../preprocess';
import { addedBoxes, parseBoxDecision } from '../relabels';
import type { Box } from '../relabels';
import { cocoIndex, photoFile, readRelabels, yoloLabels, yoloRefs } from './data';
import { turnedToLabels } from './photo';

/** One dataset photo ready to be shown: upright, with the boxes training would use. */
export interface Loaded {
  ds: DatasetEntry;
  upright: Buffer;
  width: number;
  height: number;
  boxes: LabelBox[];
  /** The centre square as a box on the whole photo, for datasets prepared with "centre-crop". */
  frame: Box | null;
  /** True when the photo was stored sideways and turned to match its labels. */
  turned: boolean;
}

interface Prepared { png: Buffer; boxes: LabelBox[] }

const GREY = { r: LETTERBOX_GREY, g: LETTERBOX_GREY, b: LETTERBOX_GREY };
const FONT = 'Arial, Helvetica, sans-serif';

/** The photo's labelled boxes after your decisions, like the notebook (a box still waiting for a decision is left out). */
export async function loadPhoto(ds: DatasetEntry, ref: string): Promise<Loaded> {
  const file = await photoFile(ds, ref);
  if (!file) throw new Error('Photo not found on this computer.');
  const turnedBuffer = await turnedToLabels(ds, ref, file);
  const upright = turnedBuffer ?? (await sharp(file).rotate().jpeg({ quality: 92 }).toBuffer());
  const meta = await sharp(upright).metadata();
  const width = meta.width ?? 0, height = meta.height ?? 0;
  if (!width || !height) throw new Error('The photo could not be read.');
  const rel = readRelabels(ds.id);
  const boxes: LabelBox[] = [];
  if (ds.labels === 'yolo') {
    for (const row of yoloLabels(ds, ref) ?? []) {
      const d = parseBoxDecision(rel.boxes[`${ref}#${row.line}`]);
      if (d?.delete) continue;
      const cls = d?.cls ?? ds.classIds?.[row.cls];
      if (isWasteClass(cls)) boxes.push({ box: d?.box ?? row.box, cls });
    }
  } else {
    const photo = cocoIndex(ds)?.get(ref);
    for (const b of photo?.boxes ?? []) {
      const d = parseBoxDecision(rel.boxes[boxRef(photo!, b.ann)]);
      if (d?.delete) continue;
      const cls = d?.cls ?? (ds.ask?.[b.name] ? null : ds.classMap?.[b.name]);
      if (isWasteClass(cls)) boxes.push({ box: d?.box ?? b.box, cls });
    }
  }
  for (const a of addedBoxes(rel, ref)) boxes.push({ box: a.box, cls: a.cls });
  return { ds, upright, width, height, boxes, frame: ds.prepare === 'centre-crop' ? centreSquare(width, height) : null, turned: !!turnedBuffer };
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Draws boxes (and their class names) on a picture of the given size. */
async function drawBoxes(png: Buffer, size: { width: number; height: number }, boxes: LabelBox[]): Promise<Buffer> {
  if (!boxes.length) return png;
  const { width: W, height: H } = size;
  const stroke = Math.max(2, Math.round(W / 190)), font = Math.max(11, Math.round(W / 34));
  const parts = boxes.map(({ box, cls }) => {
    const x = box.x1 * W, y = box.y1 * H, w = (box.x2 - box.x1) * W, h = (box.y2 - box.y1) * H;
    const color = CLASS_COLORS[cls], tw = Math.round(cls.length * font * 0.6 + 8), th = font + 6;
    const ty = y - th < 0 ? y : y - th;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${color}" stroke-width="${stroke}"/>` +
      `<rect x="${x}" y="${ty}" width="${tw}" height="${th}" fill="${color}"/>` +
      `<text x="${x + 4}" y="${ty + font}" font-family="${FONT}" font-size="${font}" font-weight="700" fill="#fff">${cls}</text>`;
  });
  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`;
  return sharp(png).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
}

/** Dims everything outside `keep` (a box on the picture) and outlines it. */
async function dimOutside(png: Buffer, size: { width: number; height: number }, keep: Box): Promise<Buffer> {
  const { width: W, height: H } = size;
  const x1 = keep.x1 * W, y1 = keep.y1 * H, x2 = keep.x2 * W, y2 = keep.y2 * H;
  const dim = (x: number, y: number, w: number, h: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#000" fill-opacity="0.55"/>`;
  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">` +
    dim(0, 0, W, y1) + dim(0, y2, W, H - y2) + dim(0, y1, x1, y2 - y1) + dim(x2, y1, W - x2, y2 - y1) +
    `<rect x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" fill="none" stroke="#fff" stroke-width="${Math.max(2, Math.round(W / 220))}" stroke-dasharray="10 6"/></svg>`;
  return sharp(png).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
}

/** The picture the model trains on: the centre square (centre-crop datasets) or the whole photo fitted in a square. */
async function trainInput(l: Loaded): Promise<Prepared> {
  if (l.frame) {
    const f = l.frame;
    const left = Math.round(f.x1 * l.width), top = Math.round(f.y1 * l.height);
    const side = Math.min(l.width - left, l.height - top, Math.round((f.x2 - f.x1) * l.width));
    const png = await sharp(l.upright).extract({ left, top, width: side, height: side }).resize(MODEL_INPUT, MODEL_INPUT, { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer();
    const boxes = l.boxes.flatMap((b) => { const c = clipBox(relativeToFrame(b.box, f)); return c ? [{ box: c, cls: b.cls }] : []; });
    return { png, boxes };
  }
  const lb = letterbox(l.width, l.height, MODEL_INPUT);
  const png = await sharp(l.upright).resize(MODEL_INPUT, MODEL_INPUT, { fit: 'contain', background: GREY }).png().toBuffer();
  return { png, boxes: l.boxes.map((b) => ({ box: lb.move(b.box), cls: b.cls })) };
}

const SQUARE = { width: MODEL_INPUT, height: MODEL_INPUT };
const png = (s: sharp.Sharp) => s.png().toBuffer();

async function mosaic(main: Prepared, others: Prepared[]): Promise<Buffer> {
  const half = MODEL_INPUT / 2;
  const tiles = [main, ...others].slice(0, 4);
  const place: [0 | 1, 0 | 1][] = [[0, 0], [1, 0], [0, 1], [1, 1]];
  const inputs: sharp.OverlayOptions[] = [];
  const boxes: LabelBox[] = [];
  for (let i = 0; i < tiles.length; i++) {
    const [col, row] = place[i];
    inputs.push({ input: await sharp(tiles[i].png).resize(half, half).png().toBuffer(), left: col * half, top: row * half });
    for (const b of tiles[i].boxes) boxes.push({ cls: b.cls, box: mosaicBox(b.box, col, row) });
  }
  const base = await sharp({ create: { width: MODEL_INPUT, height: MODEL_INPUT, channels: 3, background: GREY } }).composite(inputs).png().toBuffer();
  return drawBoxes(base, SQUARE, boxes);
}

/** One step of the figure as a PNG. `others` are three more photos of the dataset, for the mosaic. */
export async function renderStep(l: Loaded, stepId: string, others: Loaded[] = [], augment: Augment = DEFAULT_AUGMENT): Promise<Buffer> {
  const whole = { width: l.width, height: l.height };
  const shown = (b: Buffer) => sharp(b).resize({ width: 768, height: 768, fit: 'inside', withoutEnlargement: true }).png().toBuffer();
  switch (stepId) {
    case 'original': return shown(l.upright);
    case 'labels': { const base = await shown(l.upright); return drawBoxes(base, await sizeOf(base), l.boxes); }
    case 'crop': {
      const base = await shown(l.upright);
      const size = await sizeOf(base);
      return drawBoxes(await dimOutside(base, size, l.frame ?? { x1: 0, y1: 0, x2: 1, y2: 1 }), size, l.boxes);
    }
    case 'train-input': { const p = await trainInput(l); return drawBoxes(p.png, SQUARE, p.boxes); }
    case 'aug-flip': {
      const p = await trainInput(l);
      return drawBoxes(await png(sharp(p.png).flop()), SQUARE, p.boxes.map((b) => ({ cls: b.cls, box: flipBox(b.box) })));
    }
    case 'aug-flipud': {
      const p = await trainInput(l);
      return drawBoxes(await png(sharp(p.png).flip()), SQUARE, p.boxes.map((b) => ({ cls: b.cls, box: flipBoxVertical(b.box) })));
    }
    case 'aug-colour': {
      const p = await trainInput(l);
      // One example at the full strength of the settings: hue turns by up to hsv_h of a full circle.
      const out = sharp(p.png).modulate({ brightness: 1 + (augment.hsv_v ?? 0), saturation: 1 + (augment.hsv_s ?? 0), hue: Math.round((augment.hsv_h ?? 0) * 360) });
      return drawBoxes(await png(out), SQUARE, p.boxes);
    }
    case 'aug-rotate': {
      const p = await trainInput(l);
      const degrees = augment.degrees ?? 0;
      const { data, info } = await sharp(p.png).rotate(degrees, { background: GREY }).toBuffer({ resolveWithObject: true });
      const out = await png(sharp(data).extract({ left: Math.round((info.width - MODEL_INPUT) / 2), top: Math.round((info.height - MODEL_INPUT) / 2), width: MODEL_INPUT, height: MODEL_INPUT }));
      return drawBoxes(out, SQUARE, p.boxes.flatMap((b) => { const r = rotateBox(b.box, degrees, MODEL_INPUT, MODEL_INPUT); return r ? [{ cls: b.cls, box: r }] : []; }));
    }
    case 'aug-shear': {
      const p = await trainInput(l);
      const degrees = augment.shear ?? 0;
      const out = await warp(p.png, (u, v) => shearPoint(u, v, -degrees));
      return drawBoxes(out, SQUARE, p.boxes.flatMap((b) => { const r = shearBox(b.box, degrees, MODEL_INPUT, MODEL_INPUT); return r ? [{ cls: b.cls, box: r }] : []; }));
    }
    case 'aug-perspective': {
      const p = await trainInput(l);
      const k = augment.perspective ?? 0;
      const out = await warp(p.png, (u, v) => perspectiveSource(u, v, k, k));
      return drawBoxes(out, SQUARE, p.boxes.flatMap((b) => { const r = perspectiveBox(b.box, k, k, MODEL_INPUT, MODEL_INPUT); return r ? [{ cls: b.cls, box: r }] : []; }));
    }
    case 'aug-zoom': {
      const p = await trainInput(l);
      const factor = 1 + (augment.scale ?? 0);
      const keep = Math.round(MODEL_INPUT / factor), off = Math.round((MODEL_INPUT - keep) / 2);
      const out = await png(sharp(p.png).extract({ left: off, top: off, width: keep, height: keep }).resize(MODEL_INPUT, MODEL_INPUT));
      return drawBoxes(out, SQUARE, p.boxes.flatMap((b) => { const z = zoomBox(b.box, factor); return z ? [{ cls: b.cls, box: z }] : []; }));
    }
    case 'aug-shift': {
      const p = await trainInput(l);
      const t = augment.translate ?? 0;
      const px = Math.round(t * MODEL_INPUT);
      const base = await sharp({ create: { width: MODEL_INPUT, height: MODEL_INPUT, channels: 3, background: GREY } }).composite([{ input: p.png, left: px, top: px }]).png().toBuffer();
      return drawBoxes(base, SQUARE, p.boxes.flatMap((b) => { const m = shiftBox(b.box, t); return m ? [{ cls: b.cls, box: m }] : []; }));
    }
    case 'aug-mosaic': return mosaic(await trainInput(l), await Promise.all(others.slice(0, 3).map(trainInput)));
    case 'aug-mixup': {
      const p = await trainInput(l);
      const other = others[0] ? await trainInput(others[0]) : null;
      if (!other) return drawBoxes(p.png, SQUARE, p.boxes);
      const top = await sharp(other.png).ensureAlpha(0.5).png().toBuffer();
      const blended = await sharp(p.png).composite([{ input: top }]).png().toBuffer();
      return drawBoxes(blended, SQUARE, [...p.boxes, ...other.boxes]);
    }
    case 'app-crop': {
      const base = await shown(l.upright);
      return dimOutside(base, await sizeOf(base), centreSquare(whole.width, whole.height));
    }
    case 'app-input': return (await appInput(l));
    case 'app-channels': return channels(await appInput(l));
    default: throw new Error(`Unknown step: ${stepId}`);
  }
}

/** Warps a picture: for every output pixel, `source(u, v)` (both measured in pixels from the centre) says which source
 * point to read (bilinear); anything outside the picture is grey, like Ultralytics' border. */
async function warp(input: Buffer, source: (u: number, v: number) => [number, number]): Promise<Buffer> {
  const { data, info } = await sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const out = Buffer.alloc(W * H * 3, LETTERBOX_GREY);
  const at = (x: number, y: number, c: number) => data[(y * W + x) * 3 + c];
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const [sx, sy] = source(i - W / 2 + 0.5, j - H / 2 + 0.5);
      const fx = sx + W / 2 - 0.5, fy = sy + H / 2 - 0.5;
      if (!(fx >= 0 && fy >= 0 && fx <= W - 1 && fy <= H - 1)) continue;
      const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(x0 + 1, W - 1), y1 = Math.min(y0 + 1, H - 1);
      const ax = fx - x0, ay = fy - y0;
      for (let c = 0; c < 3; c++) {
        out[(j * W + i) * 3 + c] = Math.round(
          at(x0, y0, c) * (1 - ax) * (1 - ay) + at(x1, y0, c) * ax * (1 - ay) + at(x0, y1, c) * (1 - ax) * ay + at(x1, y1, c) * ax * ay);
      }
    }
  }
  return sharp(out, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}

async function sizeOf(b: Buffer) {
  const m = await sharp(b).metadata();
  return { width: m.width ?? 0, height: m.height ?? 0 };
}

/** What the phone feeds the model: centre square, resized, no boxes. */
async function appInput(l: Loaded): Promise<Buffer> {
  const side = Math.min(l.width, l.height);
  return png(sharp(l.upright).extract({ left: Math.floor((l.width - side) / 2), top: Math.floor((l.height - side) / 2), width: side, height: side }).resize(MODEL_INPUT, MODEL_INPUT, { fit: 'fill' }));
}

/** The red, green and blue channels as grey pictures, plus the tensor shape. */
async function channels(input: Buffer): Promise<Buffer> {
  const half = MODEL_INPUT / 2;
  const grey = async (c: 'red' | 'green' | 'blue') => sharp(await sharp(input).extractChannel(c).png().toBuffer()).resize(half, half).toColourspace('srgb').png().toBuffer();
  const label = (text: string) => `<svg width="${half}" height="${half}" xmlns="http://www.w3.org/2000/svg"><rect width="${half}" height="${half}" fill="#183e48"/>` +
    text.split('\n').map((t, i) => `<text x="${half / 2}" y="${half / 2 - 14 + i * 24}" text-anchor="middle" font-family="${FONT}" font-size="18" font-weight="700" fill="#fff">${esc(t)}</text>`).join('') + '</svg>';
  const tiles: [Buffer, number, number][] = [
    [await grey('red'), 0, 0], [await grey('green'), half, 0], [await grey('blue'), 0, half],
    [Buffer.from(label(`float32\n[1, 3, ${MODEL_INPUT}, ${MODEL_INPUT}]\nvalues 0 to 1`)), half, half],
  ];
  return sharp({ create: { width: MODEL_INPUT, height: MODEL_INPUT, channels: 3, background: '#000' } })
    .composite(tiles.map(([input, left, top]) => ({ input, left, top }))).png().toBuffer();
}

/** Splits text into lines of at most `max` characters. */
export function wrapText(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if ((line + ' ' + word).trim().length > max) { lines.push(line); line = word; } else line = (line + ' ' + word).trim();
  }
  if (line) lines.push(line);
  return lines;
}

/** The whole preprocessing figure as one PNG with titles and captions, for a report. */
export async function renderFigure(l: Loaded, others: Loaded[], augment: Augment = DEFAULT_AUGMENT, pipelineName = ''): Promise<Buffer> {
  const steps: Step[] = stepsFor(l.ds.prepare, augment);
  const TILE = 288, GAP = 16, COLS = 4, PAD = 24;
  const width = COLS * TILE + (COLS + 1) * GAP + PAD * 2 - GAP * 2;
  const layers: sharp.OverlayOptions[] = [];
  let y = PAD;
  const text = (lines: string[], size: number, weight: number, fill: string, x: number, top: number) =>
    `<svg width="${width}" height="${lines.length * (size + 5) + 6}" xmlns="http://www.w3.org/2000/svg">${lines.map((t, i) => `<text x="${x}" y="${size + i * (size + 5)}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(t)}</text>`).join('')}</svg>`;
  const heading = [`${l.ds.name}: how one photo is prepared for the model${pipelineName ? ` (${pipelineName})` : ''}`];
  layers.push({ input: Buffer.from(text(heading, 24, 700, '#183e48', PAD, y)), left: 0, top: y });
  y += 40;
  for (const group of GROUPS) {
    const aboutLines = wrapText(group.about, 170);
    layers.push({ input: Buffer.from(text([group.title], 18, 700, '#19806d', PAD, y)), left: 0, top: y });
    y += 28;
    layers.push({ input: Buffer.from(text(aboutLines, 12, 400, '#5b7072', PAD, y)), left: 0, top: y });
    y += aboutLines.length * 17 + 12;
    const inGroup = steps.filter((s) => s.group === group.id);
    for (let i = 0; i < inGroup.length; i += COLS) {
      const row = inGroup.slice(i, i + COLS);
      let rowHeight = 0;
      for (let k = 0; k < row.length; k++) {
        const s = row[k];
        const left = PAD + k * (TILE + GAP);
        const tile = await sharp(await renderStep(l, s.id, others, augment)).resize(TILE, TILE, { fit: 'contain', background: '#f3f6f3' }).png().toBuffer();
        const caption = wrapText(s.caption, 44);
        const block = [s.title];
        layers.push({ input: tile, left, top: y });
        layers.push({ input: Buffer.from(`<svg width="${TILE}" height="${24 + caption.length * 15}" xmlns="http://www.w3.org/2000/svg"><text x="0" y="16" font-family="${FONT}" font-size="14" font-weight="700" fill="#183e48">${esc(block[0])}</text>${caption.map((t, j) => `<text x="0" y="${34 + j * 15}" font-family="${FONT}" font-size="11" fill="#5b7072">${esc(t)}</text>`).join('')}</svg>`), left, top: y + TILE + 6 });
        rowHeight = Math.max(rowHeight, TILE + 6 + 24 + caption.length * 15);
      }
      y += rowHeight + 18;
    }
    y += 6;
  }
  if (l.turned) {
    layers.push({ input: Buffer.from(text(['Note: this photo is stored sideways compared with its labels, so it was turned to match them (datasets.json: sidewaysPhotos).'], 12, 400, '#5b7072', PAD, y)), left: 0, top: y });
    y += 24;
  }
  layers.push({ input: Buffer.from(text(['Illustration: the augmentation pictures use one fixed strength to show the effect. Ultralytics picks a random strength every time, so real training pictures differ.'], 12, 400, '#5b7072', PAD, y)), left: 0, top: y });
  y += 34;
  return sharp({ create: { width, height: y + PAD, channels: 3, background: '#ffffff' } }).composite(layers).png().toBuffer();
}

// --- Choosing photos --------------------------------------------------------------------------------------------

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The same hash for the same text, so a photo always gets the same mosaic partners. */
export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const allRefs = (ds: DatasetEntry): string[] => (ds.labels === 'yolo' ? yoloRefs(ds) : [...(cocoIndex(ds)?.keys() ?? [])]);

/** How many boxes training would use in this photo (0 = the photo is not used). Reads labels only, not the photo. */
function usedBoxCount(ds: DatasetEntry, ref: string, rel: ReturnType<typeof readRelabels>): number {
  if (rel.photos[ref] === 'drop') return 0;
  if (ds.labels === 'yolo') {
    const kept = (yoloLabels(ds, ref) ?? []).filter((r) => {
      const d = parseBoxDecision(rel.boxes[`${ref}#${r.line}`]);
      return !d?.delete && (!!d?.cls || isWasteClass(ds.classIds?.[r.cls]));
    }).length;
    return kept + addedBoxes(rel, ref).length;
  }
  const photo = cocoIndex(ds)?.get(ref);
  if (!photo || photo.alwaysSkipped) return 0;
  const kept = photo.boxes.filter((b) => {
    const d = parseBoxDecision(rel.boxes[boxRef(photo, b.ann)]);
    return !d?.delete && (!!d?.cls || (!ds.ask?.[b.name] && isWasteClass(ds.classMap?.[b.name])));
  }).length;
  return kept + addedBoxes(rel, ref).length;
}

/** `n` random photos that training uses, in a fixed order for a given seed. `minBoxes` favours busier photos. */
export function sampleRefs(ds: DatasetEntry, seed: number, n: number, minBoxes = 1, exclude?: string): { ref: string; boxes: number }[] {
  const rel = readRelabels(ds.id);
  const refs = allRefs(ds).sort();
  const rnd = seeded(seed);
  for (let i = refs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [refs[i], refs[j]] = [refs[j], refs[i]]; }
  const out: { ref: string; boxes: number }[] = [];
  for (const ref of refs) {
    if (ref === exclude) continue;
    const boxes = usedBoxCount(ds, ref, rel);
    if (boxes >= minBoxes) out.push({ ref, boxes });
    if (out.length >= n) break;
  }
  return out;
}

/** Three other photos for the mosaic of `ref`. */
export async function mosaicPartners(ds: DatasetEntry, ref: string): Promise<Loaded[]> {
  const picks = sampleRefs(ds, hashSeed(ref), 3, 1, ref);
  return Promise.all(picks.map((p) => loadPhoto(ds, p.ref)));
}
