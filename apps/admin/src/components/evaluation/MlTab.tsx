'use client';

import { useEffect, useState } from 'react';
import { CsvButton, ErrorNote, Panel, Table } from './Parts';
import { toCsv, type DetectionMetrics } from '@/lib/evaluation';
import { CLASSES, CLASS_NAMES } from '@/lib/lab/classes';
import type { ExperimentResult, ExperimentRow, TestPhotos } from '@/lib/lab/experiments';

type Result = ExperimentResult & { detection_metrics?: DetectionMetrics };
interface Data { rows: (ExperimentRow & { testPhotos: TestPhotos | null })[] }

/**
 * The confusion matrix panel is ARCHIVED: its code is kept below but it is not shown. The per-class precision, recall
 * and F1 and the black-box and UAT results already cover the evaluation. Set this to true to show it again.
 */
const SHOW_CONFUSION_MATRIX = false;

const pct = (v: number | null | undefined) => (typeof v === 'number' ? `${(v * 100).toFixed(1)}%` : '–');
const label = (k: string) => (k === 'background' ? 'Background' : CLASS_NAMES[k] ?? k);

/** The detector's scores, read from the same results files as Detector, Compare. */
export function MlTab() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [run, setRun] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/lab/results')
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error);
        setData(body);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not read the results files.'));
  }, []);

  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const runs = data.rows.filter((r) => r.result).map((r) => ({ ...(r.result as Result), samePhotos: r.testPhotos === 'same' }));
  if (runs.length === 0) return <p className="text-sm text-muted-foreground">No finished runs yet.</p>;
  // The bundled model's study run is shown first when it is there.
  const chosen = runs.find((r) => r.experiment === run) ?? runs.find((r) => r.experiment === 'yolo26s-100ep-1') ?? runs[0];
  const m = chosen.detection_metrics;
  const matrix = SHOW_CONFUSION_MATRIX ? m?.confusion_matrix : undefined;

  const csv = () =>
    toCsv(
      ['run', 'model', 'same_test_photos', 'test_photos', 'map50', 'map50_95', 'precision', 'recall', 'f1', 'model_mb', 'phone_ms_best'],
      runs.map((r) => [r.experiment, r.architecture, r.samePhotos ? 'yes' : 'no', r.test_photos?.all, r.map50, r.map50_95, r.detection_metrics?.precision, r.detection_metrics?.recall, r.detection_metrics?.f1, +(r.tflite.size_bytes / 1e6).toFixed(1), r.phone?.ms_best]),
    );

  return (
    <div className="space-y-5">
      <Panel title="All runs" action={<CsvButton name="snappick-ml-metrics" build={csv} />}>
        <Table
          head={['Run', 'Test photos', 'mAP50', 'mAP50-95', 'Precision', 'Recall', 'F1', 'Size', 'Phone']}
          rows={runs.map((r) => [
            <span key="n" className="font-bold">{r.experiment}</span>,
            `${r.test_photos?.all ?? '–'}${r.samePhotos ? '' : ' (different set)'}`,
            pct(r.map50),
            pct(r.map50_95),
            pct(r.detection_metrics?.precision),
            pct(r.detection_metrics?.recall),
            pct(r.detection_metrics?.f1),
            `${(r.tflite.size_bytes / 1e6).toFixed(1)} MB`,
            r.phone ? `${r.phone.ms_best} ms` : '–',
          ])}
        />
        <p className="mt-3 text-xs text-muted-foreground">Scores are directly comparable only between runs tested on the same photos.</p>
      </Panel>

      <label className="flex items-center gap-2 text-sm font-bold">
        Details for
        <select value={chosen.experiment} onChange={(e) => setRun(e.target.value)} className="h-10 rounded-xl border border-border bg-white px-3 text-sm">
          {runs.map((r) => (
            <option key={r.experiment} value={r.experiment}>{r.experiment}</option>
          ))}
        </select>
      </label>

      <Panel title="Per class">
        <Table
          head={['Class', 'Test boxes', 'mAP50', 'Precision', 'Recall', 'F1']}
          rows={CLASSES.map((k) => [label(k), chosen.test_boxes?.[k] ?? '–', pct(chosen.per_class_map50[k]), pct(m?.per_class?.[k]?.precision), pct(m?.per_class?.[k]?.recall), pct(m?.per_class?.[k]?.f1)])}
        />
        {!m && <p className="mt-3 text-sm text-muted-foreground">Precision, recall and F1 have not been computed for this run yet (no <code>detection_metrics</code> in its results file).</p>}
        {m?.best_conf !== undefined && <p className="mt-3 text-xs text-muted-foreground">Precision, recall and F1 at confidence {m.best_conf.toFixed(2)}, the threshold with the best F1.</p>}
      </Panel>

      {matrix && (
        <Panel title="Confusion matrix">
          <Table
            head={[matrix.rows === 'actual' ? 'Actual \\ Predicted' : 'Predicted \\ Actual', ...matrix.labels.map(label)]}
            rows={matrix.matrix.map((row, i) => {
              const max = Math.max(1, ...row);
              return [
                <span key="l" className="font-bold">{label(matrix.labels[i])}</span>,
                ...row.map((v, j) => (
                  <span key={j} className="inline-block min-w-12 rounded-lg px-2 py-1 text-center" style={{ background: `rgba(25,128,109,${(v / max) * 0.35})`, fontWeight: i === j ? 700 : 400 }}>{v}</span>
                )),
              ];
            })}
          />
          <p className="mt-3 text-xs text-muted-foreground">Counts of boxes matched at IoU 0.5. Background means a missed item or a false detection. Shading is relative within each row.</p>
        </Panel>
      )}
    </div>
  );
}
