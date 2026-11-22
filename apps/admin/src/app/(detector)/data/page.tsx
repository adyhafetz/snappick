'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Camera, Download, RefreshCw, Smartphone } from 'lucide-react';
import { ClassBars } from '@/components/lab/ClassBars';
import type { DatasetStatus } from '@/lib/lab/server/overview';
import type { CommunitySync } from '@/lib/lab/server/community';
import { cn } from '@/lib/utils';

interface Overview {
  datasets: DatasetStatus[];
  totals: { ready: number; waitingPhotos: number; waitingBoxes: number; boxes: Record<string, number> };
}

const when = (iso: string) => new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function DataPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [sync, setSync] = useState<CommunitySync | null>(null);

  const load = useCallback(async (refresh = false) => {
    const [r, c] = await Promise.all([fetch(`/api/lab/overview${refresh ? '?refresh=1' : ''}`), fetch('/api/lab/community')]);
    const body = await r.json();
    if (!r.ok) setError(body.error);
    else { setError(null); setData(body); }
    if (c.ok) setSync((await c.json()).sync);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function download(id: string) {
    setBusy(id);
    setError(null);
    try {
      const r = await fetch('/api/lab/datasets/labels', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      await load(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function updateFromApp() {
    setBusy('community');
    setError(null);
    try {
      const r = await fetch('/api/lab/community', { method: 'POST' });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      setSync(body.sync);
      await load(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  const t = data?.totals;
  const own = data?.datasets.find((d) => d.id === 'own-malaysia');
  const community = data?.datasets.find((d) => d.id === 'community-photos');
  const publicSets = (data?.datasets ?? []).filter((d) => !d.local);
  const toLabelElsewhere = publicSets.reduce((n, d) => n + d.waitingPhotos, 0);

  return (
    <div className="animate-appear space-y-5">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-black tracking-tight">Data</h1>
        <button type="button" onClick={() => void load(true)} className="h-9 px-3 rounded-xl border border-border bg-white text-xs font-bold flex items-center gap-1.5">
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {error && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {!data && !error && <p className="text-sm text-muted-foreground">Loading…</p>}

      {data && t && (
        <>
          <div className="grid gap-4 md:grid-cols-2">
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
            </div>
            <div className="rounded-3xl bg-white border border-border p-5 flex flex-col">
              <p className="text-sm font-bold text-muted-foreground">Items by class</p>
              <div className="mt-3"><ClassBars boxes={t.boxes} /></div>
              <p className="text-xs text-muted-foreground mt-4">Every class needs enough examples. A class with far fewer than the others will be recognised worst.</p>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-black uppercase tracking-wide text-muted-foreground mb-2">Photos made here</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-3xl bg-white border border-border p-5">
                <div className="flex items-center gap-3">
                  <Camera size={20} className="text-primary shrink-0" />
                  <p className="font-black flex-1">My photos</p>
                  {own && own.waitingPhotos > 0 && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700">{own.waitingPhotos} to label</span>}
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  {own ? `${own.ready.toLocaleString()} labelled${own.waitingPhotos ? ` · ${own.waitingPhotos.toLocaleString()} still to label` : ''}` : 'None yet'}
                </p>
                <p className="text-xs text-muted-foreground mt-2">Photos you took yourself, for example single items on the floor. Add them, mark each item and its class, and they join training. About one in five items is kept back for testing.</p>
                <Link href="/data/own" className="mt-4 h-10 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold inline-flex items-center gap-1.5">
                  Add and label <ArrowRight size={15} />
                </Link>
              </div>

              <div className="rounded-3xl bg-white border border-border p-5">
                <div className="flex items-center gap-3">
                  <Smartphone size={20} className="text-primary shrink-0" />
                  <p className="font-black flex-1">Photos from the app</p>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  {sync ? `${sync.photos.toLocaleString()} photos, ${sync.boxes.toLocaleString()} items · updated ${when(sync.syncedAt)}` : 'Not copied yet'}
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  Scans people chose to share. Only photos whose label edits you have checked in <Link href="/review" className="font-bold text-primary">Review</Link> are copied, cut to the centre square like the phone sees them.
                  {sync && sync.skipped > 0 && ` ${sync.skipped} were left out (no usable item).`}
                </p>
                <button type="button" onClick={() => void updateFromApp()} disabled={busy !== null}
                  className="mt-4 h-10 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-50">
                  <RefreshCw size={14} className={busy === 'community' ? 'animate-spin' : ''} /> {busy === 'community' ? 'Copying…' : 'Update from the app'}
                </button>
                {community && community.ready > 0 && <p className="text-xs text-muted-foreground mt-2">{community.ready.toLocaleString()} ready to train on.</p>}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-3 mb-2">
              <h2 className="text-sm font-black uppercase tracking-wide text-muted-foreground">Public datasets</h2>
              {toLabelElsewhere > 0 && (
                <Link href="/review/labels" className="text-xs font-bold text-primary">{toLabelElsewhere.toLocaleString()} photos need a decision · Start labelling</Link>
              )}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {publicSets.map((d) => (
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
          </div>
        </>
      )}
    </div>
  );
}
