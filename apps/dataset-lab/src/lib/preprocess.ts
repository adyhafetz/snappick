import type { WasteClass } from './classes';
import { AUGMENTATIONS, DEFAULT_AUGMENT, isOn, type Augment } from './pipeline';
import type { Box } from './review';

/**
 * The Preprocessing page shows what happens to one photo on its way into the model. Everything here is plain geometry
 * (no images), so it can be tested: how a box moves when a photo is cropped, resized, flipped, rotated or zoomed.
 * Boxes are normalised (0 to 1 of the picture they sit on). The step list says what the page and the figure show.
 */

export interface LabelBox { box: Box; cls: WasteClass }

/** Colour of each class on every picture, so the figures read the same everywhere. */
export const CLASS_COLORS: Record<WasteClass, string> = {
  plastic: '#a855f7',
  glass: '#06b6d4',
  metal: '#94a3b8',
  paper: '#eab308',
  food_waste: '#22c55e',
  general_waste: '#b45309',
};

/** The size the model trains and scans at (the app's manifest input). */
export const MODEL_INPUT = 384;
/** Ultralytics pads photos that are not square with this grey. */
export const LETTERBOX_GREY = 114;

const clamp01 = (n: number) => Math.min(Math.max(n, 0), 1);
const area = (b: Box) => Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1);

/** A box clipped to the picture; null when less than `minVisible` of it is left (it moved out of view). */
export function clipBox(b: Box, minVisible = 0.5): Box | null {
  const clipped = { x1: clamp01(b.x1), y1: clamp01(b.y1), x2: clamp01(b.x2), y2: clamp01(b.y2) };
  const before = area(b);
  if (before <= 0 || area(clipped) < minVisible * before) return null;
  if (clipped.x2 - clipped.x1 < 0.005 || clipped.y2 - clipped.y1 < 0.005) return null;
  return clipped;
}

/** A box on the whole photo -> the same box on the centre square (a frame given on the whole photo). */
export function relativeToFrame(b: Box, frame: Box): Box {
  const w = frame.x2 - frame.x1, h = frame.y2 - frame.y1;
  return { x1: (b.x1 - frame.x1) / w, y1: (b.y1 - frame.y1) / h, x2: (b.x2 - frame.x1) / w, y2: (b.y2 - frame.y1) / h };
}

/** The centre square of a width x height photo as a box on the whole photo (what the phone keeps). */
export function centreSquare(width: number, height: number): Box {
  const side = Math.min(width, height);
  const x1 = (width - side) / 2 / width, y1 = (height - side) / 2 / height;
  return { x1, y1, x2: 1 - x1, y2: 1 - y1 };
}

/** Fit a width x height photo inside a square of `size` without distorting it (letterbox). Returns the placed
 * photo size and its offset, and a function that moves a box from the photo to the square. */
export function letterbox(width: number, height: number, size: number) {
  const scale = size / Math.max(width, height);
  const w = Math.round(width * scale), h = Math.round(height * scale);
  const left = Math.floor((size - w) / 2), top = Math.floor((size - h) / 2);
  const move = (b: Box): Box => ({
    x1: (left + b.x1 * w) / size, y1: (top + b.y1 * h) / size, x2: (left + b.x2 * w) / size, y2: (top + b.y2 * h) / size,
  });
  return { width: w, height: h, left, top, move };
}

export function flipBox(b: Box): Box {
  return { x1: 1 - b.x2, y1: b.y1, x2: 1 - b.x1, y2: b.y2 };
}

/** Where a box ends up when a width x height picture is turned `degrees` clockwise about its centre and the centre
 * part (the original size) is kept. The new box is the smallest upright box around the turned corners, which is
 * larger than the item itself: a tilted item gets a looser box, like in training. */
export function rotateBox(b: Box, degrees: number, width: number, height: number): Box | null {
  const t = (degrees * Math.PI) / 180;
  const cos = Math.cos(t), sin = Math.sin(t);
  const corners: [number, number][] = [[b.x1, b.y1], [b.x2, b.y1], [b.x1, b.y2], [b.x2, b.y2]];
  const moved = corners.map(([nx, ny]) => {
    const x = nx * width - width / 2, y = ny * height - height / 2;
    return [(x * cos - y * sin + width / 2) / width, (x * sin + y * cos + height / 2) / height] as const;
  });
  const xs = moved.map((p) => p[0]), ys = moved.map((p) => p[1]);
  return clipBox({ x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) });
}

/** The size of the picture after turning it (before the centre is cut back out). */
export function rotatedSize(width: number, height: number, degrees: number) {
  const t = (Math.abs(degrees) * Math.PI) / 180;
  return { width: Math.round(Math.abs(width * Math.cos(t)) + Math.abs(height * Math.sin(t))), height: Math.round(Math.abs(width * Math.sin(t)) + Math.abs(height * Math.cos(t))) };
}

/** Zooming in by `factor` keeps the centre 1/factor of the picture; boxes that mostly leave it are dropped. */
export function zoomBox(b: Box, factor: number): Box | null {
  const keep = 1 / factor, off = (1 - keep) / 2;
  return clipBox({ x1: (b.x1 - off) / keep, y1: (b.y1 - off) / keep, x2: (b.x2 - off) / keep, y2: (b.y2 - off) / keep });
}

/** A box on a tile of the 2 x 2 mosaic (column and row 0 or 1). */
export function mosaicBox(b: Box, col: 0 | 1, row: 0 | 1): Box {
  return { x1: (col + b.x1) / 2, y1: (row + b.y1) / 2, x2: (col + b.x2) / 2, y2: (row + b.y2) / 2 };
}

export function flipBoxVertical(b: Box): Box {
  return { x1: b.x1, y1: 1 - b.y2, x2: b.x2, y2: 1 - b.y1 };
}

/** The smallest upright box around a box's four corners after `move` (a function on pixel positions measured from the
 * picture centre) has been applied; null when it mostly leaves the picture. */
function movedBox(b: Box, width: number, height: number, move: (x: number, y: number) => [number, number]): Box | null {
  const corners: [number, number][] = [[b.x1, b.y1], [b.x2, b.y1], [b.x1, b.y2], [b.x2, b.y2]];
  const pts = corners.map(([nx, ny]) => move(nx * width - width / 2, ny * height - height / 2));
  const xs = pts.map((p) => (p[0] + width / 2) / width), ys = pts.map((p) => (p[1] + height / 2) / height);
  return clipBox({ x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) });
}

/** Shear: x moves by y * tan(degrees) (pixels from the centre). */
export const shearPoint = (x: number, y: number, degrees: number): [number, number] => [x + y * Math.tan((degrees * Math.PI) / 180), y];
export const shearBox = (b: Box, degrees: number, width: number, height: number) => movedBox(b, width, height, (x, y) => shearPoint(x, y, degrees));

/** Perspective: a point (pixels from the centre) is divided by 1 + px * x + py * y, which squeezes one side of the picture. */
export const perspectivePoint = (x: number, y: number, px: number, py: number): [number, number] => {
  const w = 1 + px * x + py * y;
  return [x / w, y / w];
};
export const perspectiveBox = (b: Box, px: number, py: number, width: number, height: number) => movedBox(b, width, height, (x, y) => perspectivePoint(x, y, px, py));
/** The source point that lands on output point (u, v) of a perspective warp (the warp's inverse). */
export const perspectiveSource = (u: number, v: number, px: number, py: number): [number, number] => {
  const w = 1 - (px * u + py * v);
  return [u / w, v / w];
};

/** Shift: the picture moves right and down by `fraction` of its size. */
export function shiftBox(b: Box, fraction: number): Box | null {
  return clipBox({ x1: b.x1 + fraction, y1: b.y1 + fraction, x2: b.x2 + fraction, y2: b.y2 + fraction });
}

// --- What the page shows ---------------------------------------------------------------------------------------

export type StepGroup = 'prepare' | 'augment' | 'app';
export interface Step { id: string; group: StepGroup; title: string; caption: string }

export const GROUPS: { id: StepGroup; title: string; about: string }[] = [
  { id: 'prepare', title: 'A. Preparing the training photo', about: 'Done once, before training, by the training notebook.' },
  { id: 'augment', title: 'B. Augmentation while training', about: 'Done randomly to every photo in every epoch by Ultralytics. Each picture below shows one example with a fixed strength; real training picks a random strength each time.' },
  { id: 'app', title: 'C. In the app when you scan', about: 'Done on the phone to every photo before the model sees it.' },
];

/** The settings of one augmentation in words, for a caption: "degrees 15". */
const settingsText = (id: string, augment: Augment) =>
  AUGMENTATIONS.find((a) => a.id === id)!.params.map((p) => `${p.key} ${augment[p.key] ?? p.default}`).join(', ');

/** The steps for a dataset: photos prepared with "centre-crop" have the extra crop step, and the augmentation steps
 * are the ones switched on in `augment` (default: Ultralytics' defaults). */
export function stepsFor(prepare: 'as-is' | 'centre-crop' | undefined, augment: Augment = DEFAULT_AUGMENT): Step[] {
  const crop = prepare === 'centre-crop';
  const augmentSteps: Step[] = AUGMENTATIONS.filter((a) => isOn(a, augment)).map((a) => ({
    id: `aug-${a.id}`, group: 'augment' as const, title: a.title,
    caption: `${a.about} Setting: ${settingsText(a.id, augment)}.${a.id === 'mosaic' ? ' Shown as a plain 2 x 2 layout; Ultralytics uses a random centre.' : ''}`,
  }));
  return [
    { id: 'original', group: 'prepare', title: '1. Original photo', caption: 'As it comes in the dataset (turned upright; see the note when a photo is stored sideways).' },
    { id: 'labels', group: 'prepare', title: '2. Labels', caption: 'Boxes after your decisions (deleted boxes removed, fixed classes applied), coloured by SnapPick class.' },
    ...(crop ? [{ id: 'crop', group: 'prepare' as const, title: '3. Centre square', caption: 'Like the phone, only the centre square is used. Boxes are clipped to it; a box is dropped if less than half of it is left or it is smaller than 12 px at the model input.' }] : []),
    { id: 'train-input', group: 'prepare', title: `${crop ? '4' : '3'}. Resize to ${MODEL_INPUT} x ${MODEL_INPUT}`, caption: crop ? 'The square is resized (Lanczos) to the model input size.' : 'Used as it is; a photo that is not square is fitted inside the square and padded with grey (letterbox).' },
    ...augmentSteps,
    { id: 'app-crop', group: 'app', title: '1. Centre square', caption: 'The phone keeps the centre square of the photo (manifest: resize = centre_crop).' },
    { id: 'app-input', group: 'app', title: `2. Resize to ${MODEL_INPUT} x ${MODEL_INPUT}`, caption: 'The square is resized to the model input (manifest input width and height).' },
    { id: 'app-channels', group: 'app', title: '3. Model input', caption: `Each colour channel is divided by 255 (values 0 to 1) and laid out channels first: float32 [1, 3, ${MODEL_INPUT}, ${MODEL_INPUT}] (manifest: NCHW, normalize 0-1).` },
  ];
}
