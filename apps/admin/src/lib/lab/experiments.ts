/** The results file a training run saves (<run name>.json), kept in ml/baseline/experiments/. */
export interface ExperimentResult {
  format: 2;
  experiment: string;
  architecture: string;
  imgsz: number;
  epochs_max: number;
  patience: number;
  epochs_run: number | null;
  stopped_early: boolean;
  training_hours: number;
  trained_at: string;
  datasets: { id: string; name: string }[];
  map50: number;
  map50_95: number | null;
  map50_by_dataset: Record<string, number>;
  per_class_map50: Record<string, number>;
  per_class_map50_by_dataset: Record<string, Record<string, number>>;
  test_photos: Record<string, number>;
  test_set_fingerprint: string;
  train_photos: Record<string, number>;
  decisions: Record<string, Record<string, number>>;
  label_check_flags: Record<string, number>;
  tflite: { size_bytes: number; matches_app_contract: boolean };
  /** The recipe the run used and how often each dataset was shown per epoch (older results may lack them). */
  recipe?: string;
  repeat?: Record<string, number>;
}

export interface ExperimentRow {
  file: string;
  result: ExperimentResult | null;
  error: string | null;
}

/** Reads one results file; a broken file is shown as an error row instead of hiding the others. */
export function parseExperiment(file: string, text: string): ExperimentRow {
  try {
    const r = JSON.parse(text) as ExperimentResult;
    if (r.format !== 2 || typeof r.map50 !== 'number' || !r.map50_by_dataset || !Array.isArray(r.datasets)) {
      return { file, result: null, error: 'Not a results file from the current notebook.' };
    }
    return { file, result: r, error: null };
  } catch {
    return { file, result: null, error: 'Not valid JSON.' };
  }
}

/** The dataset whose accuracy ranks runs: the first one listed in the run (the clean photos). */
export function primaryDataset(rows: ExperimentRow[]): string | null {
  return rows.find((r) => r.result)?.result?.datasets[0]?.id ?? null;
}

/** Best first by the primary dataset's accuracy, then overall accuracy. */
export function sortExperiments(rows: ExperimentRow[]): ExperimentRow[] {
  const primary = primaryDataset(rows);
  const key = (r: ExperimentRow) => [primary ? r.result?.map50_by_dataset[primary] ?? -1 : -1, r.result?.map50 ?? -1];
  return [...rows].sort((a, b) => {
    const [ap, aa] = key(a), [bp, ba] = key(b);
    return bp - ap || ba - aa || a.file.localeCompare(b.file);
  });
}

/** The test-set fingerprint most runs share: runs with another one were tested on different photos. */
export function commonFingerprint(rows: ExperimentRow[]): string | null {
  const counts = new Map<string, number>();
  for (const r of rows) if (r.result) counts.set(r.result.test_set_fingerprint, (counts.get(r.result.test_set_fingerprint) ?? 0) + 1);
  let best: string | null = null, n = 0;
  for (const [fp, c] of counts) if (c > n) { best = fp; n = c; }
  return best;
}
