import { describe, expect, it } from 'vitest';
import { retrainName } from './final-setup';
import { AUGMENTATIONS, BUILTIN_PIPELINES, checkAugment, checkRepeat, DEFAULT_AUGMENT, isOn, parsePipeline, serializePipeline, slugify } from './pipeline';
import { centreSquare, clipBox, flipBox, flipBoxVertical, letterbox, mosaicBox, perspectiveBox, perspectivePoint, perspectiveSource, relativeToFrame, rotatedSize, rotateBox, shearBox, shiftBox, stepsFor, zoomBox } from './preprocess';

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

describe('retrain names with a recipe', () => {
  it('adds a non-standard recipe and never reuses a number', () => {
    expect(retrainName([], 'light')).toBe('yolo26s-retrain-1-light');
    expect(retrainName(['yolo26s-retrain-1-light'])).toBe('yolo26s-retrain-2');
    expect(retrainName(['yolo26s-retrain-1', 'yolo26s-retrain-10'], 'light')).toBe('yolo26s-retrain-2-light');
  });
});
