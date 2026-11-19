'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Download, RefreshCw } from 'lucide-react';
import { ClassBars } from '@/components/ClassBars';
import type { DatasetStatus } from '@/lib/server/overview';
import { cn } from '@/lib/utils';

interface Overview {
  datasets: DatasetStatus[];
  totals: { ready: number; waitingPhotos: number; waitingBoxes: number; boxes: Record<string, number> };
}

export default function DatasetsPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    const r = await fetch(`/api/overview${refresh ? '?refresh=1' : ''}`);
    const body = await r.json();
    if (!r.ok) setError(body.error);
    else { setError(null); setData(body); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function download(id: string) {
    setBusy(id);
    setError(null);
    try {
      const r = await fetch('/api/datasets/labels', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      await load(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  const t = data?.totals;
  return (
    <div className="animate-appear space-y-5">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-black tracking-tight">Datasets</h1>
        <button type="button" onClick={() => void load(true)} className="h-9 px-3 rounded-xl border border-border bg-white text-xs font-bold flex items-center gap-1.5">
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {error && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {!data && !error && <p className="text-sm text-muted-foreground">Loading…</p>}

      {data && t && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-3xl bg-white border border-border p-5 flex flex-col">
            <p className="text-sm font-bold text-muted-foreground">To label</p>
            <p className="text-5xl font-black tracking-tight mt-1 tabular-nums">{t.waitingPhotos.toLocaleString()}</p>
            <p className="text-sm text-muted-foreground">photos</p>
            <ul className="mt-4 space-y-1 text-sm">
              {data.datasets.filter((d) => d.waitingPhotos > 0).map((d) => (
                <li key={d.id} className="flex justify-between"><span>{d.name}</span><span className="font-bold tabular-nums">{d.waitingPhotos.toLocaleString()}</span></li>
              ))}
            </ul>
            {t.waitingPhotos > 0 ? (
              <Link href="/label" className="mt-auto pt-5">
                <span className="h-11 w-full rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center justify-center gap-1.5">
                  Start labelling <ArrowRight size={15} />
                </span>
              </Link>
            ) : data.datasets.some((d) => !d.available) ? (
              <p className="text-sm text-muted-foreground mt-2">Download {data.datasets.filter((d) => !d.available).map((d) => d.name).join(' and ')} below to see what needs labelling.</p>
            ) : (
              <p className="text-sm text-muted-foreground mt-2">All done.</p>
            )}
          </div>

          <div className="rounded-3xl bg-white border border-border p-5">
            <p className="text-sm font-bold text-muted-foreground">Ready to train</p>
            <p className="text-5xl font-black tracking-tight mt-1 tabular-nums">{t.ready.toLocaleString()}</p>
            <p className="text-sm text-muted-foreground">photos</p>
            <ul className="mt-4 space-y-1 text-sm">
              {data.datasets.map((d) => (
                <li key={d.id} className="flex justify-between">
                  <span>{d.name}</span>
                  <span className="font-bold tabular-nums">{d.available ? d.ready.toLocaleString() : '–'}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5"><ClassBars boxes={t.boxes} /></div>
          </div>
        </div>
      )}

      {data && (
        <div className="grid gap-3 md:grid-cols-2">
          {data.datasets.map((d) => (
            <div key={d.id} className="rounded-3xl bg-white border border-border p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="font-black">{d.name}</p>
                <span className={cn('text-[11px] font-bold px-2 py-0.5 rounded-full',
                  !d.available ? 'bg-amber-500/15 text-amber-700' : d.waitingPhotos ? 'bg-secondary text-foreground' : 'bg-primary/10 text-primary')}>
                  {!d.available ? 'Not downloaded' : d.waitingPhotos ? 'To label' : 'Ready'}
                </span>
              </div>
              {d.available ? (
                <p className="text-sm text-muted-foreground mt-1">
                  {d.ready.toLocaleString()} ready{d.waitingPhotos ? ` · ${d.waitingPhotos.toLocaleString()} to label` : ''}
                </p>
              ) : d.getIt === 'download-labels' ? (
                <button type="button" onClick={() => void download(d.id)} disabled={busy !== null}
                  className="mt-3 h-9 px-3 rounded-xl bg-primary text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50">
                  <Download size={13} /> {busy === d.id ? 'Downloading…' : 'Download'}
                </button>
              ) : (
                <p className="text-sm text-amber-700 mt-1">Add its files to ml/data/{d.id}</p>
              )}
              {d.credit && <p className="text-[11px] text-muted-foreground mt-3">{d.credit}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
