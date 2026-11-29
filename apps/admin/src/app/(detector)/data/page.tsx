'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ExternalLink, Lock, RefreshCw, Upload } from 'lucide-react';
import { ClassBars } from '@/components/lab/ClassBars';
import { NewPhotosBar } from '@/components/lab/NewPhotosBar';
import { useDrive } from '@/components/lab/useDrive';
import type { CommunitySync } from '@/lib/lab/server/community';
import type { PoolCounts } from '@/lib/lab/server/pool';

interface Setup {
  setup: { modelName: string; epochs: number; patience: number; imgsz: number; batch: number; seed: number; recipe: string };
  publicDatasets: { id: string; name: string; credit: string | null; train: number | null; test: number | null }[];
  snappick: { approved: number; waiting: number; boxes: Record<string, number> };
}
interface Pool { counts: PoolCounts }

const secondary = 'h-10 px-4 rounded-xl border border-border bg-white hover:border-primary/40 text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50';
const primary = 'h-10 px-5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50';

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

  const drive = useDrive();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // The result of connecting Drive comes back in the address; show it once, then tidy the address.
    const q = new URLSearchParams(window.location.search);
    if (q.get('drive') === 'connected') setNote('Google Drive is connected.');
    if (q.get('drive') === 'error') setError(q.get('message') ?? 'The Google connection failed.');
    if (q.has('drive')) window.history.replaceState(null, '', window.location.pathname);
  }, []);
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

  async function addAll() {
    setBusy('add');
    setError(null);
    setNote(null);
    try {
      let added = 0;
      const problems: string[] = [];
      if (inDrive > 0) {
        const d = await drive.importAll();
        added += d.added;
        if (d.failed.length) problems.push(`${plural(d.failed.length, 'Drive file')} could not be read as photos.`);
        if (d.left) problems.push(`${plural(d.left, 'photo')} still in Drive: press Add again.`);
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
      if (problems.length) setError(problems.join(' '));
      await Promise.all([load(), drive.reload()]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }
  async function upload(files: File[]) {
    setBusy('upload');
    setError(null);
    try {
      const done = await drive.upload(files, (i, of) => setNote(`Uploading ${i} of ${of}…`));
      setNote(`${done.uploaded} of ${done.of} uploaded to Drive, waiting in Review.`);
      if (done.failed.length) setError(done.failed.slice(0, 3).join(' · '));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
      await Promise.all([load(), drive.reload()]);
    }
  }
  async function disconnect() {
    if (!window.confirm('Disconnect Google Drive? The photos stay in your Drive and in Review.')) return;
    setError(null);
    try {
      await drive.disconnect();
      setNote('Google Drive is disconnected.');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      await drive.reload();
    }
  }

  const waiting = pool ? pool.counts.byStatus.new + pool.counts.byStatus.labelled : 0;
  const d = drive.status;
  const inDrive = d?.waiting ?? 0;
  const fromApp = pending ?? 0;
  const newCount = inDrive + fromApp;

  return (
    <div className="animate-appear space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Photos</h1>
          <p className="text-sm text-muted-foreground mt-1">Add our own photos from Google Drive and the photos app users shared. They are checked in Review before any training uses them.</p>
        </div>
        <button type="button" onClick={() => void load()} className="h-9 px-3 rounded-xl border border-border bg-white text-xs font-bold flex items-center gap-1.5">
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {error && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {note && <p className="rounded-2xl bg-primary/10 border border-primary/20 p-3 text-sm font-semibold text-primary">{note}</p>}
      {!setup && !error && <p className="text-sm text-muted-foreground">Loading…</p>}

      <div>
      <NewPhotosBar
        counts={{ inDrive, fromApp, added: pool ? pool.counts.total - pool.counts.byStatus.rejected : 0, waiting }}
        actions={
          <>
            {waiting > 0 && (
              <Link href="/review" className="h-10 px-3 rounded-xl text-sm font-bold text-primary inline-flex items-center gap-1.5 hover:underline">
                {waiting.toLocaleString()} to review <ArrowRight size={14} />
              </Link>
            )}
            {d?.configured && !d.connected && (
              // A full page visit, not a client-side one: Google shows its own screen.
              // eslint-disable-next-line @next/next/no-html-link-for-pages
              <a href="/api/drive/connect" className={secondary}>Connect Google Drive</a>
            )}
            {d?.connected && (
              <>
                {d.folderUrl && <a href={d.folderUrl} target="_blank" rel="noopener noreferrer" className={secondary}><ExternalLink size={15} /> Open Drive</a>}
                <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden
                  onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) void upload(files); }} />
                <button type="button" disabled={busy !== null} onClick={() => input.current?.click()} className={secondary}>
                  <Upload size={15} /> {busy === 'upload' ? 'Uploading…' : 'Upload'}
                </button>
              </>
            )}
            <button type="button" onClick={() => void addAll()} disabled={busy !== null || (newCount === 0 && pending !== null && (pool?.counts.bySource.app ?? 0) === 0)} className={primary}>
              {busy === 'add' ? 'Adding…' : 'Add'}
            </button>
          </>
        }
      />
      <p className="mt-2 px-1 text-xs text-muted-foreground">
        {!d ? 'Checking Google Drive…'
          : !d.configured ? 'Google Drive is not set up on this admin, so only app users’ photos can be added.'
          : d.error ? d.error
          : !d.connected ? 'Connect Google Drive to add your own photos from snappick/images.'
          : `Google Drive: ${d.email ?? 'connected'} · snappick/images holds ${d.total} ${d.total === 1 ? 'file' : 'files'}${d.skipped ? ` (${d.skipped} not JPEG, PNG or WebP under 25 MB)` : ''}`}
        {d?.connected && <button type="button" onClick={() => void disconnect()} className="ml-2 font-bold hover:text-destructive">Disconnect</button>}
      </p>
      </div>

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
