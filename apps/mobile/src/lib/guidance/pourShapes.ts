/**
 * Shapes for poured liquid in the guide scenes, as SVG path strings in canvas units. They are worklets so GuideScene can
 * rebuild them every frame on the UI thread; plain functions in tests.
 */

/** X of the stream at height `y`: it leaves the mouth sideways and curves down like a falling jet (x grows with sqrt of the fall). */
export function streamX(mouthX: number, mouthY: number, groundY: number, drift: number, y: number): number {
  'worklet';
  const span = Math.max(groundY - mouthY, 1);
  const f = Math.min(Math.max((y - mouthY) / span, 0), 1);
  return mouthX + drift * Math.sqrt(f);
}

/**
 * The falling stream between heights `top` and `bottom`: a curved ribbon that is `width` wide at the mouth, narrows as it
 * falls and ripples slightly over time `t`. Empty when there is nothing to draw.
 */
export function streamPath(
  mouthX: number,
  mouthY: number,
  groundY: number,
  drift: number,
  top: number,
  bottom: number,
  width: number,
  t: number,
): string {
  'worklet';
  if (width <= 0.05 || bottom - top <= 0.1) return '';
  const n = 12;
  const span = Math.max(groundY - mouthY, 1);
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= n; i++) {
    const y = top + ((bottom - top) * i) / n;
    const f = Math.min(Math.max((y - mouthY) / span, 0), 1);
    const ripple = 0.35 * f * Math.sin(y * 0.35 - t * 16);
    const x = streamX(mouthX, mouthY, groundY, drift, y) + ripple;
    const half = (width / 2) * (1 - 0.4 * f);
    left.push(`${(x - half).toFixed(2)} ${y.toFixed(2)}`);
    right.push(`${(x + half).toFixed(2)} ${y.toFixed(2)}`);
  }
  right.reverse();
  return `M ${left.join(' L ')} L ${right.join(' L ')} Z`;
}

/** Radius multipliers for an irregular puddle outline (fixed, so the puddle keeps its shape while it grows). */
const BLOB = [1, 0.86, 1.08, 0.92, 1.12, 0.95, 1, 0.84, 1.06, 0.9, 1.1, 0.94];

/** An irregular, flattened puddle centred at (cx, cy), `width` wide, with a smooth wavy edge; empty when there is nothing to draw. */
export function puddlePath(cx: number, cy: number, width: number): string {
  'worklet';
  if (width <= 0.2) return '';
  const rx = width / 2;
  const ry = width * 0.12;
  const n = BLOB.length;
  const px: number[] = [];
  const py: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    px.push(cx + Math.cos(a) * rx * BLOB[i]);
    py.push(cy + Math.sin(a) * ry * BLOB[i]);
  }
  // Quadratic curves through the midpoints of the outline points give a smooth, blobby edge.
  const mid = (i: number) => `${((px[i] + px[(i + 1) % n]) / 2).toFixed(2)} ${((py[i] + py[(i + 1) % n]) / 2).toFixed(2)}`;
  let d = `M ${mid(n - 1)}`;
  for (let i = 0; i < n; i++) d += ` Q ${px[i].toFixed(2)} ${py[i].toFixed(2)} ${mid(i)}`;
  return d + ' Z';
}
