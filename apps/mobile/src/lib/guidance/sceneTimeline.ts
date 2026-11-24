/**
 * Keyframe tracks for the guide scenes (see components/guidance/GuideScene.tsx). A scene is a set of sprites whose
 * position, rotation, scale and opacity are sampled from one looping clock, so every loop is frame-for-frame identical.
 * The functions are worklets so the UI thread can call them from useAnimatedStyle; they are plain TypeScript in tests.
 */

export type Ease = 'linear' | 'in' | 'out' | 'inOut';

/** Times in seconds (ascending) and the value at each time. ease[i] shapes the segment from key i to key i + 1. */
export interface Track {
  t: number[];
  v: number[];
  ease: Ease[];
}

/** Builds a track from [time, value, ease-into-next?] keys. The default ease is 'inOut'. */
export function track(keys: [number, number, Ease?][]): Track {
  if (keys.length === 0) throw new Error('A track needs at least one key');
  for (let i = 1; i < keys.length; i++) {
    if (keys[i][0] < keys[i - 1][0]) throw new Error(`Track keys must be in time order (key ${i})`);
  }
  return { t: keys.map((k) => k[0]), v: keys.map((k) => k[1]), ease: keys.map((k) => k[2] ?? 'inOut') };
}

/** A track that never changes. */
export function constant(value: number): Track {
  return { t: [0], v: [value], ease: ['linear'] };
}

export function applyEase(ease: Ease, p: number): number {
  'worklet';
  if (ease === 'in') return p * p;
  if (ease === 'out') return 1 - (1 - p) * (1 - p);
  if (ease === 'inOut') return p * p * (3 - 2 * p);
  return p;
}

/** Value of the track at time `time`, holding the first and last values outside the keys. */
export function sample(tr: Track, time: number): number {
  'worklet';
  const n = tr.t.length;
  if (time <= tr.t[0]) return tr.v[0];
  if (time >= tr.t[n - 1]) return tr.v[n - 1];
  let i = 0;
  while (i < n - 2 && time >= tr.t[i + 1]) i++;
  const span = tr.t[i + 1] - tr.t[i];
  const p = span <= 0 ? 1 : (time - tr.t[i]) / span;
  return tr.v[i] + (tr.v[i + 1] - tr.v[i]) * applyEase(tr.ease[i], p);
}

/** Rotates a point (relative to a sprite's centre) clockwise by `deg`, in screen coordinates (y points down). */
export function rotatePoint(x: number, y: number, deg: number): { x: number; y: number } {
  'worklet';
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: x * c - y * s, y: x * s + y * c };
}
