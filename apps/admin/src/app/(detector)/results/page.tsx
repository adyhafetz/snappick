'use client';

import Link from 'next/link';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Rocket } from 'lucide-react';
import { CompareCharts } from '@/components/lab/CompareCharts';
import { CLASSES, CLASS_NAMES } from '@/lib/lab/classes';
import type { ExperimentRow, TestPhotos } from '@/lib/lab/experiments';
import { cn } from '@/lib/utils';

type Row = ExperimentRow & { hasModel: boolean; testPhotos: TestPhotos | null };
interface Live { version: string; map50: number | null; perClass: Record<string, number>; sizeBytes: number | null; source: string | null; built: string | null }
interface Data { rows: Row[]; fingerprint: string | null; publicFingerprint: string | null; primary: string | null; live: Live | null }

const pct = (v: number | undefined | null) => (typeof v === 'number' ? `${(v * 100).toFixed(1)}%` : '–');

export default function ComparePage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [sent, setSent] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const r = await fetch('/api/lab/results');
    const body = await r.json();
    if (!r.ok) setError(body.error);
    else setData(body);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function sendToRelease(run: string) {
    setBusy(run);
    setError(null);
    try {
      const r = await fetch('/api/lab/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ run }) });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      setSent((s) => ({ ...s, [run]: body.version }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  const rows = data?.rows ?? [];
  const good = rows.filter((r) => r.result);
  const datasets: { id: string; name: string }[] = [];
  for (const r of good) for (const d of r.result!.datasets) if (!datasets.some((x) => x.id === d.id)) datasets.push(d);
  // The overall score is ranked only between runs tested on exactly the same photos. A retrain also holds out SnapPick
  // photos, so its overall score is on other photos; its six public-dataset columns are still on the same photos.
  const comparable = good.filter((r) => r.testPhotos === 'same');
  const publicComparable = good.filter((r) => r.testPhotos === 'same' || r.testPhotos === 'public-same');
  const best = (list: Row[], pick: (r: Row) => number | undefined) => Math.max(...list.map((r) => pick(r) ?? -1));
  const bestOverall = best(comparable, (r) => r.result!.map50);
  const bestBy = (id: string) => best(publicComparable, (r) => r.result!.map50_by_dataset[id]);

  return (
    <div className="animate-appear space-y-5">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-black tracking-tight">Compare</h1>
        </div>
        <p className="text-sm text-muted-foreground mt-1">Score on test photos the model never trained on. The overall score is ranked only between runs tested on exactly the same photos. A retrain also tests on some SnapPick photos, so only its six public-dataset columns are compared one to one with the earlier runs.</p>
      </div>
      {error && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {!data && !error && <p className="text-sm text-muted-foreground">Loading…</p>}

      {data && rows.length === 0 && (
        <div className="rounded-3xl bg-white border border-dashed border-border p-8 text-center">
          <p className="font-black">No finished runs yet</p>
          <p className="text-sm text-muted-foreground mt-1">Results appear here when a run finishes.</p>
          <Link href="/train" className="mt-4 inline-flex h-10 px-4 rounded-xl bg-primary text-white text-sm font-bold items-center">Go to Train</Link>
        </div>
      )}

      {data && good.length > 0 && <CompareCharts rows={rows} datasets={datasets} />}

      {data && rows.length > 0 && (
        <div className="overflow-x-auto rounded-3xl bg-white border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground border-b border-border">
                <th className="p-3 font-bold">Run</th>
                <th className="p-3 font-bold text-right">Overall</th>
                {datasets.map((d) => <th key={d.id} className="p-3 font-bold text-right">{d.name}</th>)}
                <th className="p-3 font-bold text-right">Size</th>
                <th className="p-3 font-bold text-right">Phone speed</th>
                <th className="p-3 font-bold text-right">Trained in</th>
              </tr>
            </thead>
            <tbody>
              {data.live && (
                <tr className="border-b border-border text-muted-foreground">
                  <td className="p-3">In the app now ({data.live.version})</td>
                  <td className="p-3 text-right">{pct(data.live.map50)}</td>
                  {datasets.map((d) => <td key={d.id} className="p-3 text-right">–</td>)}
                  <td className="p-3 text-right">{data.live.sizeBytes ? `${(data.live.sizeBytes / 1e6).toFixed(1)} MB` : '–'}</td>
                  <td className="p-3 text-right">–</td>
                  <td className="p-3 text-right">–</td>
                </tr>
              )}
              {rows.map((row) => {
                const r = row.result;
                if (!r) return <tr key={row.file} className="border-b border-border"><td className="p-3" colSpan={datasets.length + 5}>{row.file}: <span className="text-destructive">{row.error}</span></td></tr>;
                const same = row.testPhotos === 'same';
                const publicSame = row.testPhotos === 'public-same';
                return (
                  <Fragment key={row.file}>
                    <tr className="border-b border-border cursor-pointer hover:bg-secondary/40" onClick={() => setOpen(open === row.file ? null : row.file)}>
                      <td className="p-3">
                        <span className="font-bold">{r.experiment}</span>
                        {!same && publicSame && <span className="block text-[11px] text-amber-700">also tested on SnapPick photos: compare the public columns only</span>}
                        {!same && !publicSame && <span className="block text-[11px] text-amber-700">other test photos or labels</span>}
                      </td>
                      <td className={cn('p-3 text-right', same && r.map50 === bestOverall && comparable.length > 1 && 'font-black text-primary')}>{pct(r.map50)}</td>
                      {datasets.map((d) => {
                        const v = r.map50_by_dataset[d.id];
                        return <td key={d.id} className={cn('p-3 text-right', (same || publicSame) && v !== undefined && v === bestBy(d.id) && publicComparable.length > 1 && 'font-black text-primary')}>{pct(v)}</td>;
                      })}
                      <td className="p-3 text-right">{(r.tflite.size_bytes / 1e6).toFixed(1)} MB</td>
                      <td className="p-3 text-right" title={r.phone ? `${r.phone.device}, ${r.phone.delegate}, ${r.phone.threads} threads; worst round ${Math.round(r.phone.ms_worst)} ms` : undefined}>
                        {r.phone ? `${Math.round(r.phone.ms_best)} ms` : '–'}
                      </td>
                      <td className="p-3 text-right">{r.training_hours.toFixed(1)} h</td>
                    </tr>
                    {open === row.file && (
                      <tr className="border-b border-border bg-secondary/30">
                        <td colSpan={datasets.length + 5} className="p-4 space-y-3">
                          <table className="text-xs">
                            <tbody>
                              {CLASSES.map((c) => (
                                <tr key={c}>
                                  <td className="pr-6 py-0.5">{CLASS_NAMES[c]}</td>
                                  <td className="pr-6 py-0.5 text-right font-bold">{pct(r.per_class_map50[c])}</td>
                                  {datasets.map((d) => <td key={d.id} className="pr-6 py-0.5 text-right text-muted-foreground">{pct(r.per_class_map50_by_dataset[d.id]?.[c])}</td>)}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {!r.stopped_early && <p className="text-xs text-amber-700">Still improving when it ended. A longer run may do better.</p>}
                          {!r.tflite.matches_app_contract && <p className="text-xs text-destructive">This model cannot be used in the app (its tensor shapes do not match).</p>}
                          <div className="flex flex-wrap items-center gap-3">
                            {r.tflite.matches_app_contract && row.hasModel && !sent[r.experiment] && (
                              <button type="button" disabled={busy !== null} onClick={(e) => { e.stopPropagation(); void sendToRelease(r.experiment); }}
                                className="h-10 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50">
                                <Rocket size={15} /> {busy === r.experiment ? 'Sending…' : 'Send to Release as a candidate'}
                              </button>
                            )}
                            {sent[r.experiment] && (
                              <p className="text-sm font-bold text-primary flex items-center gap-2">
                                <CheckCircle2 size={16} /> Registered as {sent[r.experiment].toUpperCase()}. <Link href="/models" className="underline">Open Release</Link> to test it and set it live.
                              </p>
                            )}
                            {!row.hasModel && <p className="text-xs text-muted-foreground">Its model file is not on this computer, so it cannot be sent to Release.</p>}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
