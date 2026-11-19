'use client';

import { Fragment, useEffect, useState } from 'react';
import { CLASSES } from '@/lib/classes';
import type { ExperimentRow } from '@/lib/experiments';
import { cn } from '@/lib/utils';

/** The bundled app model is run yolo11s-100ep-2 (from its own results file), shown as a reference row. */
const BUNDLED_SCORES: Record<string, string> = { 'garbage-classification': '86.3%', 'malaysian-trash': '71.9%' };
const pct = (v: number | undefined | null) => (typeof v === 'number' ? `${(v * 100).toFixed(1)}%` : '–');

export default function ResultsPage() {
  const [rows, setRows] = useState<ExperimentRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/results').then(async (r) => {
      const body = await r.json();
      if (!r.ok) setError(body.error);
      else setRows(body.rows);
    });
  }, []);

  const datasets: { id: string; name: string }[] = [];
  for (const r of rows ?? []) for (const d of r.result?.datasets ?? []) if (!datasets.some((x) => x.id === d.id)) datasets.push(d);

  return (
    <div className="animate-appear space-y-5">
      <div>
        <h1 className="text-2xl font-black tracking-tight">Results</h1>
        <p className="text-sm text-muted-foreground mt-1">Accuracy on photos the model never saw while training. Goal: 90% on {datasets[0]?.name ?? 'Garbage Classification'}.</p>
      </div>
      {error && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {!rows && !error && <p className="text-sm text-muted-foreground">Loading…</p>}
      {rows && rows.length === 0 && <p className="text-sm text-muted-foreground">No results yet. Start a training run on the Train page.</p>}
      {rows && rows.length > 0 && (
        <div className="overflow-x-auto rounded-3xl bg-white border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground border-b border-border">
                <th className="p-3 font-bold">Run</th>
                {datasets.map((d) => <th key={d.id} className="p-3 font-bold text-right">{d.name}</th>)}
                <th className="p-3 font-bold text-right">Overall</th>
                <th className="p-3 font-bold text-right">Size</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border text-muted-foreground">
                <td className="p-3">Current app model (v0 = run yolo11s-100ep-2)</td>
                {datasets.map((d) => <td key={d.id} className="p-3 text-right">{BUNDLED_SCORES[d.id] ?? '–'}</td>)}
                <td className="p-3 text-right">83.8%</td><td className="p-3 text-right">37.9 MB</td>
              </tr>
              {rows.map((row) => {
                const r = row.result;
                if (!r) return <tr key={row.file} className="border-b border-border"><td className="p-3" colSpan={datasets.length + 3}>{row.file}: <span className="text-destructive">{row.error}</span></td></tr>;
                return (
                  <Fragment key={row.file}>
                    <tr className="border-b border-border cursor-pointer hover:bg-secondary/40" onClick={() => setOpen(open === row.file ? null : row.file)}>
                      <td className="p-3 font-bold">{r.experiment}</td>
                      {datasets.map((d, i) => {
                        const v = r.map50_by_dataset[d.id];
                        return <td key={d.id} className={cn('p-3 text-right', i === 0 && 'font-black', i === 0 && (v ?? 0) >= 0.9 && 'text-primary')}>{pct(v)}</td>;
                      })}
                      <td className="p-3 text-right">{pct(r.map50)}</td>
                      <td className="p-3 text-right">{(r.tflite.size_bytes / 1e6).toFixed(1)} MB</td>
                    </tr>
                    {open === row.file && (
                      <tr className="border-b border-border bg-secondary/30">
                        <td colSpan={datasets.length + 3} className="p-4">
                          <table className="text-xs">
                            <tbody>
                              {CLASSES.map((c) => (
                                <tr key={c}>
                                  <td className="pr-6 py-0.5 capitalize">{c}</td>
                                  {datasets.map((d) => <td key={d.id} className="pr-6 py-0.5 text-right">{pct(r.per_class_map50_by_dataset[d.id]?.[c])}</td>)}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {!r.stopped_early && <p className="text-xs text-amber-700 mt-2">Still improving when it ended. A longer run may do better.</p>}
                          {!r.tflite.matches_app_contract && <p className="text-xs text-destructive mt-2">This model cannot be used in the app.</p>}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
          <p className="text-[11px] text-muted-foreground p-3">The first row is the model bundled in the app (it is run yolo11s-100ep-2, scored on that run&apos;s test photos). Runs whose test photos differ slightly are only roughly comparable.</p>
        </div>
      )}
    </div>
  );
}
