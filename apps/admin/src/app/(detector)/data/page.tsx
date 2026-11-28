'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, FolderOpen, Lock, RefreshCw } from 'lucide-react';
import { ClassBars } from '@/components/lab/ClassBars';
import { DriveCard } from '@/components/lab/DriveCard';
import { NewPhotosBar } from '@/components/lab/NewPhotosBar';
import type { CommunitySync } from '@/lib/lab/server/community';
import type { PoolCounts } from '@/lib/lab/server/pool';

interface Setup {
  setup: { modelName: string; epochs: number; patience: number; imgsz: number; batch: number; seed: number; recipe: string };
  publicDatasets: { id: string; name: string; credit: string | null; train: number | null; test: number | null }[];
  snappick: { approved: number; waiting: number; boxes: Record<string, number> };
}
interface Pool { counts: PoolCounts; drop: { folder: string; waiting: number } }

export default function PhotosPage() {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [pool, setPool] = useState<Pool | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [s, p, c] = await Promise.all([fetch('/api/lab/setup'), fetch('/api/lab/pool'), fetch('/api/lab/community')]);
      const body = await s.json();
      if (!s.ok) setError(body.error);
      else { setError(null); setSetup(body); }
      if (p.ok) setPool(await p.json());
      if (c.ok) setPending((await c.json()).pending);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

  async function addAll() {
    setBusy('add');
    setError(null);
    setNote(null);
    try {
      let added = 0;
      if (inFolder > 0) {
        const r = await fetch('/api/lab/pool', post({ addFromFolder: true }));
        const body = await r.json();
        if (!r.ok) throw new Error(body.error);
        added += body.added;
        if (body.failed.length) setError(`${body.failed.length} files in the folder could not be read as photos.`);
      }
      let removed = 0;
      // Always sync: it also drops app photos that are no longer shared, even when nothing new is waiting.
      {
        const r = await fetch('/api/lab/community', { method: 'POST' });
        const body = await r.json();
        if (!r.ok) throw new Error(body.error);
        added += (body.sync as CommunitySync).added;
        removed = (body.sync as CommunitySync).removed ?? 0;
      }
      const parts = [added ? `${plural(added, 'photo')} added, waiting in Review.` : 'Nothing new to add.'];
      if (removed) parts.push(`${plural(removed, 'photo')} no longer shared in the app removed.`);
      setNote(parts.join(' '));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }
  async function openFolder() {
    setBusy('open');
    setError(null);
    try {
      const r = await fetch('/api/lab/pool/open', { method: 'POST' });
      if (!r.ok) throw new Error((await r.json()).error);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  const waiting = pool ? pool.counts.byStatus.new + pool.counts.byStatus.labelled : 0;
  const inFolder = pool?.drop.waiting ?? 0;
  const fromApp = pending ?? 0;
  const newCount = inFolder + fromApp;

  return (
    <div className="animate-appear space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Photos</h1>
          <p className="text-sm text-muted-foreground mt-1">Add our own photos and the photos app users shared. They are checked in Review before any training uses them.</p>
        </div>
        <button type="button" onClick={() => void load()} className="h-9 px-3 rounded-xl border border-border bg-white text-xs font-bold flex items-center gap-1.5">
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {error && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {note && <p className="rounded-2xl bg-primary/10 border border-primary/20 p-3 text-sm font-semibold text-primary">{note}</p>}
      {!setup && !error && <p className="text-sm text-muted-foreground">Loading…</p>}

      <NewPhotosBar
        counts={{ inFolder, fromApp, added: pool ? pool.counts.total - pool.counts.byStatus.rejected : 0 }}
        actions={
          <>
            {waiting > 0 && (
              <Link href="/review" className="h-10 px-3 rounded-xl text-sm font-bold text-primary inline-flex items-center gap-1.5 hover:underline">
                {waiting.toLocaleString()} to review <ArrowRight size={14} />
              </Link>
            )}
            <button type="button" onClick={() => void openFolder()} disabled={busy !== null} title={pool?.drop.folder}
              className="h-10 px-4 rounded-xl border border-border bg-white hover:border-primary/40 text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50">
              <FolderOpen size={15} /> Open folder
            </button>
            <button type="button" onClick={() => void addAll()} disabled={busy !== null || (newCount === 0 && pending !== null && (pool?.counts.bySource.app ?? 0) === 0)}
              className="h-10 px-5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50">
              {busy === 'add' ? 'Adding…' : 'Add'}
            </button>
          </>
        }
      />

      <DriveCard onAdded={load} />

      {setup && (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-3xl bg-white border border-border p-5">
              <p className="text-sm font-bold text-muted-foreground">Approved SnapPick photos</p>
              <p className="text-5xl font-black tracking-tight mt-1 tabular-nums">{setup.snappick.approved.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground mt-2">These join the next retrain.{setup.snappick.waiting > 0 && ` ${setup.snappick.waiting.toLocaleString()} more are waiting in Review.`}</p>
            </div>
            <div className="rounded-3xl bg-white border border-border p-5">
              <p className="text-sm font-bold text-muted-foreground mb-3">Items in approved photos</p>
              <ClassBars boxes={setup.snappick.boxes} />
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-border p-5">
            <h2 className="text-sm font-black uppercase tracking-wide text-muted-foreground flex items-center gap-2"><Lock size={13} /> Locked training setup</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Fixed, so every retrain can be compared with the last: {setup.setup.modelName}, {setup.setup.epochs} rounds (stops early after {setup.setup.patience} without gain),
              {' '}{setup.setup.imgsz} px, batch {setup.setup.batch}, seed {setup.setup.seed}, and these six public datasets with their label corrections already applied. The recipe is {setup.setup.recipe} unless you choose another one in the Recipe step.
            </p>
            <ul className="mt-3 grid gap-x-8 gap-y-1 text-sm md:grid-cols-2">
              {setup.publicDatasets.map((d) => (
                <li key={d.id} title={d.credit ?? undefined} className="flex justify-between gap-3">
                  <span>{d.name}</span>
                  <span className="text-muted-foreground tabular-nums text-right">
                    {d.train !== null && d.test !== null ? `${(d.train + d.test).toLocaleString()} photos (${d.train.toLocaleString()} train, ${d.test.toLocaleString()} test)` : 'count not available'}
                  </span>
                </li>
              ))}
            </ul>
            {setup.publicDatasets.every((d) => d.train !== null && d.test !== null) && (
              <p className="mt-3 border-t border-border pt-3 text-sm flex justify-between gap-3 font-bold tabular-nums">
                <span>Public photos in total</span>
                <span className="text-right">
                  {setup.publicDatasets.reduce((n, d) => n + d.train! + d.test!, 0).toLocaleString()} ({setup.publicDatasets.reduce((n, d) => n + d.train!, 0).toLocaleString()} train, {setup.publicDatasets.reduce((n, d) => n + d.test!, 0).toLocaleString()} test)
                </span>
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
