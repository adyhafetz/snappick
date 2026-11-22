'use client';

import Link from 'next/link';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Rocket } from 'lucide-react';
import { CLASSES } from '@/lib/lab/classes';
import type { ExperimentRow } from '@/lib/lab/experiments';
import { cn } from '@/lib/utils';

type Row = ExperimentRow & { hasModel: boolean };
interface Live { version: string; map50: number | null; perClass: Record<string, number>; sizeBytes: number | null; source: string | null; built: string | null }
interface Data { rows: Row[]; fingerprint: string | null; primary: string | null; live: Live | null }

const pct = (v: number | undefined | null) => (typeof v === 'number' ? `${(v * 100).toFixed(1)}%` : '–');
const NAMES: Record<string, string> = { plastic: 'Plastic', glass: 'Glass', metal: 'Metal', paper: 'Paper & cardboard', food_waste: 'Food waste', general_waste: 'General waste' };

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
  // Only runs tested on the same photos can be ranked against each other.
  const comparable = good.filter((r) => r.result!.test_set_fingerprint === data?.fingerprint);
  const best = (pick: (r: Row) => number | undefined) => Math.max(...comparable.map((r) => pick(r) ?? -1));
  const bestOverall = best((r) => r.result!.map50);
  const bestBy = (id: string) => best((r) => r.result!.map50_by_dataset[id]);

  return (
    <div className="animate-appear space-y-5">
      <div>
        <h1 className="text-2xl font-black tracking-tight">Compare</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Accuracy (mAP50) on photos each model never saw while training. Models are only ranked against each other when they were tested on the same photos;
          to compare models fairly, train them together with <Link href="/train" className="font-bold text-primary">Compare models</Link>.
        </p>
      </div>
      {error && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {!data && !error && <p className="text-sm text-muted-foreground">Loading…</p>}

      {data && rows.length === 0 && (
        <div className="rounded-3xl bg-white border border-dashed border-border p-8 text-center">
          <p className="font-black">No finished runs yet</p>
          <p className="text-sm text-muted-foreground mt-1">Start one on the Train page. When a run finishes, its results appear here by themselves.</p>
          <Link href="/train" className="mt-4 inline-flex h-10 px-4 rounded-xl bg-primary text-white text-sm font-bold items-center">Go to Train</Link>
        </div>
      )}

      {data && rows.length > 0 && (
        <div className="overflow-x-auto rounded-3xl bg-white border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground border-b border-border">
                <th className="p-3 font-bold">Run</th>
                <th className="p-3 font-bold text-right">Overall</th>
                {datasets.map((d) => <th key={d.id} className="p-3 font-bold text-right">{d.name}</th>)}
                <th className="p-3 font-bold text-right">Size</th>
                <th className="p-3 font-bold text-right">Trained in</th>
              </tr>
            </thead>
            <tbody>
              {data.live && (
                <tr className="border-b border-border text-muted-foreground">
                  <td className="p-3">In the app now ({data.live.version}) <span className="block text-[11px]">scored on its own test photos</span></td>
                  <td className="p-3 text-right">{pct(data.live.map50)}</td>
                  {datasets.map((d) => <td key={d.id} className="p-3 text-right">–</td>)}
                  <td className="p-3 text-right">{data.live.sizeBytes ? `${(data.live.sizeBytes / 1e6).toFixed(1)} MB` : '–'}</td>
                  <td className="p-3 text-right">–</td>
                </tr>
              )}
              {rows.map((row) => {
                const r = row.result;
                if (!r) return <tr key={row.file} className="border-b border-border"><td className="p-3" colSpan={datasets.length + 4}>{row.file}: <span className="text-destructive">{row.error}</span></td></tr>;
                const same = r.test_set_fingerprint === data.fingerprint;
                return (
                  <Fragment key={row.file}>
                    <tr className="border-b border-border cursor-pointer hover:bg-secondary/40" onClick={() => setOpen(open === row.file ? null : row.file)}>
                      <td className="p-3">
                        <span className="font-bold">{r.experiment}</span>
                        <span className="block text-[11px] text-muted-foreground">
                          {r.epochs_run ?? r.epochs_max} epochs · {r.imgsz} px{r.recipe && r.recipe !== 'standard' ? ` · ${r.recipe}` : ''}
                          {!same && <span className="text-amber-700"> · other test photos</span>}
                        </span>
                      </td>
                      <td className={cn('p-3 text-right', same && r.map50 === bestOverall && comparable.length > 1 && 'font-black text-primary')}>{pct(r.map50)}</td>
                      {datasets.map((d) => {
                        const v = r.map50_by_dataset[d.id];
                        return <td key={d.id} className={cn('p-3 text-right', same && v !== undefined && v === bestBy(d.id) && comparable.length > 1 && 'font-black text-primary')}>{pct(v)}</td>;
                      })}
                      <td className="p-3 text-right">{(r.tflite.size_bytes / 1e6).toFixed(1)} MB</td>
                      <td className="p-3 text-right">{r.training_hours.toFixed(1)} h</td>
                    </tr>
                    {open === row.file && (
                      <tr className="border-b border-border bg-secondary/30">
                        <td colSpan={datasets.length + 4} className="p-4 space-y-3">
                          <table className="text-xs">
                            <tbody>
                              {CLASSES.map((c) => (
                                <tr key={c}>
                                  <td className="pr-6 py-0.5">{NAMES[c]}</td>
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
          <p className="text-[11px] text-muted-foreground p-3">
            Bold green marks the best score among runs tested on the same photos. Open a run for its scores per class. A score on one dataset says how that kind of photo goes; the in-app model was scored on different photos, so compare it only as a rough guide.
          </p>
        </div>
      )}
    </div>
  );
}
