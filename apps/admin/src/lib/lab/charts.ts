/** The numbers behind the Compare page's graphs, kept apart from the drawing so they can be tested. */
import type { ExperimentRow, TestPhotos } from './experiments';

export interface ChartRun {
  name: string;
  /** Overall mAP50, 0..1. */
  overall: number;
  perClass: Record<string, number>;
  byDataset: Record<string, number>;
  /** Phone time per photo in ms (best round), when measured. */
  ms: number | null;
  testPhotos: TestPhotos;
}

/**
 * The runs a graph may show. Overall and per-material scores need exactly the same test photos ("same"); per-dataset scores
 * can also include retrains whose six public test sets are the same ("public-same"). Other runs are never drawn.
 */
export function chartRuns(rows: (ExperimentRow & { testPhotos: TestPhotos | null })[], allow: TestPhotos[] = ['same']): ChartRun[] {
  return rows.flatMap((row) => {
    const r = row.result;
    if (!r || !row.testPhotos || !allow.includes(row.testPhotos)) return [];
    return [{
      name: r.experiment, overall: r.map50, perClass: r.per_class_map50 ?? {}, byDataset: r.map50_by_dataset ?? {},
      ms: r.phone?.ms_best ?? null, testPhotos: row.testPhotos,
    }];
  });
}

/** How many runs a grouped graph shows at once: one per colour. */
export const MAX_SERIES = 4;

/** Which colour slot each shown run has. A run keeps its colour while it stays shown. */
export type Slots = Record<string, number>;

export function defaultSlots(names: string[]): Slots {
  return Object.fromEntries(names.slice(0, MAX_SERIES).map((n, i) => [n, i]));
}

/** Shows or hides a run. A newly shown run takes the first free colour; when all are taken nothing changes. */
export function toggleSlot(slots: Slots, name: string): Slots {
  if (name in slots) {
    const { [name]: _removed, ...rest } = slots;
    void _removed;
    return rest;
  }
  const used = new Set(Object.values(slots));
  const free = Array.from({ length: MAX_SERIES }, (_, i) => i).find((i) => !used.has(i));
  return free === undefined ? slots : { ...slots, [name]: free };
}

/** Axis ticks that enclose the values, in whole steps. Used for the scatter graph, whose axes need not start at zero. */
export function ticks(values: number[], step: number): number[] {
  if (!values.length || step <= 0) return [];
  const from = Math.floor(Math.min(...values) / step);
  let to = Math.ceil(Math.max(...values) / step);
  if (to === from) to += 1;
  return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step);
}
