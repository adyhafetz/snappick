import type { Box } from './relabels';

export interface YoloRow {
  line: number;
  cls: number;
  box: Box;
}

/**
 * YOLO label lines -> boxes, exactly like the baseline notebook's parse_yolo_lines (and v0): polygons become boxes,
 * values are clamped to 0..1, unreadable or empty boxes are skipped, and line numbers are kept (they are box refs).
 */
export function parseYoloLines(text: string): YoloRow[] {
  const rows: YoloRow[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const v = raw.trim().split(/\s+/).filter(Boolean);
    let cls: number, cx: number, cy: number, w: number, h: number;
    if (v.length === 5) {
      [cls, cx, cy, w, h] = [Math.trunc(Number(v[0])), Number(v[1]), Number(v[2]), Number(v[3]), Number(v[4])];
    } else if (v.length > 5 && v.length % 2 === 1) {
      const nums = v.slice(1).map(Number);
      const xs = nums.filter((_, k) => k % 2 === 0), ys = nums.filter((_, k) => k % 2 === 1);
      cls = Math.trunc(Number(v[0]));
      cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      w = Math.max(...xs) - Math.min(...xs);
      h = Math.max(...ys) - Math.min(...ys);
    } else return;
    if (![cls, cx, cy, w, h].every(Number.isFinite)) return;
    const clamp = (n: number) => Math.min(Math.max(n, 0), 1);
    [cx, cy, w, h] = [clamp(cx), clamp(cy), clamp(w), clamp(h)];
    if (w <= 0 || h <= 0) return;
    rows.push({ line: i + 1, cls, box: { x1: cx - w / 2, y1: cy - h / 2, x2: cx + w / 2, y2: cy + h / 2 } });
  });
  return rows;
}
