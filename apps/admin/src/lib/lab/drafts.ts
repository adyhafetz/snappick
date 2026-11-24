import { isWasteClass } from './classes';
import { MIN_BOX_SIDE } from './relabels';
import type { Box, Draft } from './review';

function validBox(b: unknown): Box | null {
  const o = b as Partial<Box> | null;
  if (!o || ![o.x1, o.y1, o.x2, o.y2].every((n) => typeof n === 'number' && n >= 0 && n <= 1)) return null;
  const box = o as Box;
  return box.x2 - box.x1 >= MIN_BOX_SIDE && box.y2 - box.y1 >= MIN_BOX_SIDE ? box : null;
}

/** Parses a drafts file (ml/data/review-suggestions/<dataset id>.json); entries that are not understood are skipped (a draft is only a hint). */
export function parseDrafts(text: string): Record<string, Draft> {
  let data: { format?: number; items?: Record<string, Record<string, unknown>> };
  try { data = JSON.parse(text); } catch { return {}; }
  if (!data || data.format !== 1 || !data.items) return {};
  const out: Record<string, Draft> = {};
  for (const [key, v] of Object.entries(data.items)) {
    const kind = v.kind;
    if (kind !== 'add' && kind !== 'move' && kind !== 'delete') continue;
    const box = v.box === undefined || v.box === null ? null : validBox(v.box);
    const cls = isWasteClass(v.cls) ? v.cls : null;
    if (kind !== 'delete' && !box) continue;
    if (kind === 'add' && !cls) continue;
    out[key] = { kind, cls, box, by: String(v.by ?? 'AI'), confidence: String(v.confidence ?? ''), note: String(v.note ?? '').slice(0, 120) };
  }
  return out;
}
