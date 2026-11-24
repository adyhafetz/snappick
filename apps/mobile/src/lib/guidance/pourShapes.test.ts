import { describe, expect, it } from 'vitest';
import { puddlePath, streamPath, streamX } from './pourShapes';

const points = (d: string) =>
  d
    .replace(/[MLQZ]/g, ' ')
    .trim()
    .split(/\s+/)
    .map(Number)
    .reduce<[number, number][]>((acc, v, i, arr) => (i % 2 === 0 ? [...acc, [v, arr[i + 1]]] : acc), []);

describe('pour shapes', () => {
  it('curves the stream: it starts at the mouth and drifts sideways as it falls', () => {
    expect(streamX(100, 50, 170, 9, 50)).toBe(100);
    expect(streamX(100, 50, 170, 9, 170)).toBeCloseTo(109);
    // Falls more steeply near the ground than at the mouth (a jet leaving sideways, then falling).
    const a = streamX(100, 50, 170, 9, 80) - streamX(100, 50, 170, 9, 50);
    const b = streamX(100, 50, 170, 9, 170) - streamX(100, 50, 170, 9, 140);
    expect(a).toBeGreaterThan(b);
    // Clamped outside the fall.
    expect(streamX(100, 50, 170, 9, 0)).toBe(100);
    expect(streamX(100, 50, 170, 9, 400)).toBeCloseTo(109);
  });

  it('draws the stream as a closed ribbon from top to bottom, narrower at the bottom', () => {
    const d = streamPath(100, 50, 170, 9, 50, 170, 4, 0);
    expect(d.startsWith('M ')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    const pts = points(d);
    expect(pts).toHaveLength(26);
    const ys = pts.map((p) => p[1]);
    expect(Math.min(...ys)).toBeCloseTo(50);
    expect(Math.max(...ys)).toBeCloseTo(170);
    const widthAt = (i: number) => pts[pts.length - 1 - i][0] - pts[i][0];
    expect(widthAt(0)).toBeCloseTo(4);
    expect(widthAt(12)).toBeLessThan(widthAt(0));
  });

  it('draws nothing when there is no stream or puddle', () => {
    expect(streamPath(100, 50, 170, 9, 50, 170, 0, 0)).toBe('');
    expect(streamPath(100, 50, 170, 9, 120, 120, 3, 0)).toBe('');
    expect(puddlePath(100, 171, 0)).toBe('');
  });

  it('draws an irregular puddle around its centre, flat and as wide as asked', () => {
    const d = puddlePath(200, 171, 30);
    expect(d.match(/Q/g)).toHaveLength(12); // a smooth curve through every outline point
    const pts = points(d);
    expect(pts.length).toBe(25);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(27);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(35);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(10);
    // Not an ellipse: the distance from the centre varies around the edge.
    const r = pts.map(([x, y]) => Math.hypot((x - 200) / 15, (y - 171) / 3.6));
    expect(Math.max(...r) - Math.min(...r)).toBeGreaterThan(0.15);
  });
});
