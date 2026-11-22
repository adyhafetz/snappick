'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Download, FolderInput, RefreshCw, Smartphone } from 'lucide-react';
import { ClassBars } from '@/components/lab/ClassBars';
import type { DatasetStatus } from '@/lib/lab/server/overview';
import type { CommunitySync } from '@/lib/lab/server/community';
import type { PoolCounts } from '@/lib/lab/server/pool';
import { cn } from '@/lib/utils';

interface Overview {
  datasets: DatasetStatus[];
  totals: { ready: number; waitingPhotos: number; waitingBoxes: number; boxes: Record<string, number> };
}
interface Pool { counts: PoolCounts; drop: { folder: string; waiting: number } }

const when = (iso: string) => new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function DataPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [pool, setPool] = useState<Pool | null>(null);
  const [sync, setSync] = useState<CommunitySync | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    const [r, p, c] = await Promise.all([fetch(`/api/lab/overview${refresh ? '?refresh=1' : ''}`), fetch('/api/lab/pool'), fetch('/api/lab/community')]);
    const body = await r.json();
    if (!r.ok) setError(body.error);
    else { setError(null); setData(body); }
    if (p.ok) setPool(await p.json());
    if (c.ok) setSync((await c.json()).sync);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function run<T>(id: string, url: string, init: RequestInit, done: (body: T) => string | null) {
    setBusy(id);
    setError(null);
    setNote(null);
    try {
      const r = await fetch(url, init);
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      setNote(done(body as T));
      await load(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }
  const post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

  const download = (id: string) => run<unknown>(id, '/api/lab/datasets/labels', post({ id }), () => null);
  const addMine = () => run('mine', '/api/lab/pool', post({ addFromFolder: true }), (b: { added: number; failed: string[] }) =>
    `${plural(b.added, 'photo')} added, waiting in Review.${b.failed.length ? ` ${b.failed.length} could not be read.` : ''}`);
  const checkApp = () => run('app', '/api/lab/community', { method: 'POST' }, (b: { sync: CommunitySync }) =>
    b.sync.added ? `${plural(b.sync.added, 'photo')} from app users, waiting in Review.` : 'No new photos from app users.');

  const t = data?.totals;
  const publicSets = (data?.datasets ?? []).filter((d) => !d.local);
  const waiting = pool ? pool.counts.byStatus.new + pool.counts.byStatus.labelled : 0;
  const inFolder = pool?.drop.waiting ?? 0;

  return (
    <div className="animate-appear space-y-5">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-black tracking-tight">Data</h1>
        <button type="button" onClick={() => void load(true)} className="h-9 px-3 rounded-xl border border-border bg-white text-xs font-bold flex items-center gap-1.5">
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {error && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {note && <p className="rounded-2xl bg-primary/10 border border-primary/20 p-3 text-sm font-semibold text-primary">{note}</p>}
      {!data && !error && <p className="text-sm text-muted-foreground">Loading…</p>}

      {data && t && (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-3xl bg-white border border-border p-5">
              <p className="text-sm font-bold text-muted-foreground">Ready to train</p>
              <p className="text-5xl font-black tracking-tight mt-1 tabular-nums">{t.ready.toLocaleString()}</p>
              <ul className="mt-4 space-y-1 text-sm">
                {data.datasets.map((d) => (
                  <li key={d.id} className="flex justify-between">
                    <span>{d.name}</span>
                    <span className="font-bold tabular-nums">{d.available ? d.ready.toLocaleString() : '–'}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-3xl bg-white border border-border p-5">
              <p className="text-sm font-bold text-muted-foreground mb-3">Items</p>
              <ClassBars boxes={t.boxes} />
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-border p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-black">My photos</h2>
              {waiting > 0 && (
                <Link href="/review" className="h-9 px-3 rounded-xl bg-amber-500/15 text-amber-800 text-xs font-bold inline-flex items-center gap-1.5">
                  {waiting.toLocaleString()} waiting in Review <ArrowRight size={13} />
                </Link>
              )}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <button type="button" onClick={() => void addMine()} disabled={busy !== null || inFolder === 0}
                  className="h-11 px-5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50">
                  <FolderInput size={16} /> {busy === 'mine' ? 'Adding…' : inFolder ? `Add my photos (${inFolder})` : 'Add my photos'}
                </button>
                {pool && <p className="mt-2 text-xs text-muted-foreground break-all">{inFolder ? 'Ready in' : 'Put photos in'} <span className="font-mono">{pool.drop.folder}</span></p>}
              </div>
              <div>
                <button type="button" onClick={() => void checkApp()} disabled={busy !== null}
                  className="h-11 px-5 rounded-xl border border-border bg-white hover:border-primary/40 text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50">
                  <Smartphone size={16} /> {busy === 'app' ? 'Checking…' : 'Check app users for photos'}
                </button>
                <p className="mt-2 text-xs text-muted-foreground">{sync ? `Last checked ${when(sync.syncedAt)}` : 'Not checked yet'}</p>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-black uppercase tracking-wide text-muted-foreground mb-2">Public datasets <span className="font-mono normal-case tracking-normal font-normal text-xs">ml/data</span></h2>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {publicSets.map((d) => (
                <div key={d.id} title={d.credit ?? undefined} className="rounded-2xl bg-white border border-border px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold truncate">{d.name}</p>
                    <p className="text-xs text-muted-foreground">{d.available ? `${d.ready.toLocaleString()} photos${d.waitingPhotos ? ` · ${d.waitingPhotos.toLocaleString()} to label` : ''}` : 'Not downloaded'}</p>
                  </div>
                  {!d.available && d.getIt === 'download-labels' && (
                    <button type="button" onClick={() => void download(d.id)} disabled={busy !== null}
                      className="h-8 px-3 rounded-lg bg-primary text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 shrink-0">
                      <Download size={12} /> {busy === d.id ? '…' : 'Download'}
                    </button>
                  )}
                  {!d.available && d.getIt !== 'download-labels' && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 shrink-0">Missing</span>}
                  {d.available && <span className={cn('text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0', d.waitingPhotos ? 'bg-secondary' : 'bg-primary/10 text-primary')}>{d.waitingPhotos ? 'To label' : 'Ready'}</span>}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
