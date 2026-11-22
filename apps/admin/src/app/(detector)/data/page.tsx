'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Download, FolderInput, ImagePlus, Loader2, RefreshCw, Smartphone } from 'lucide-react';
import { ClassBars } from '@/components/lab/ClassBars';
import type { DatasetStatus } from '@/lib/lab/server/overview';
import type { CommunitySync } from '@/lib/lab/server/community';
import type { PoolCounts } from '@/lib/lab/server/pool';
import { cn } from '@/lib/utils';

interface Overview {
  datasets: DatasetStatus[];
  totals: { ready: number; waitingPhotos: number; waitingBoxes: number; boxes: Record<string, number> };
}

const when = (iso: string) => new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function DataPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [pool, setPool] = useState<PoolCounts | null>(null);
  const [sync, setSync] = useState<CommunitySync | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [folder, setFolder] = useState('');
  const files = useRef<HTMLInputElement>(null);

  const load = useCallback(async (refresh = false) => {
    const [r, p, c] = await Promise.all([fetch(`/api/lab/overview${refresh ? '?refresh=1' : ''}`), fetch('/api/lab/pool'), fetch('/api/lab/community')]);
    const body = await r.json();
    if (!r.ok) setError(body.error);
    else { setError(null); setData(body); }
    if (p.ok) setPool((await p.json()).counts);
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

  async function checkApp() {
    setBusy('app');
    setError(null);
    setNote(null);
    try {
      const r = await fetch('/api/lab/community', { method: 'POST' });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      setSync(body.sync);
      const s = body.sync as CommunitySync;
      setNote(s.added ? `${s.added} new photo${s.added === 1 ? '' : 's'} from app users ${s.added === 1 ? 'is' : 'are'} waiting in Review.` : 'No new photos from app users.');
      await load(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function upload(list: FileList | null) {
    if (!list?.length) return;
    const all = [...list].filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic)$/i.test(f.name));
    setError(null);
    setNote(null);
    setProgress({ done: 0, total: all.length });
    let failed = 0, added = 0;
    // Six photos at a time: big camera photos are 4 MB each, and one request should stay small.
    for (let i = 0; i < all.length; i += 6) {
      const form = new FormData();
      for (const f of all.slice(i, i + 6)) { form.append('file', f); form.append('takenAt', String(f.lastModified)); }
      try {
        const r = await fetch('/api/lab/pool', { method: 'POST', body: form });
        const out = await r.json();
        if (!r.ok) throw new Error(out.error);
        failed += out.failed.length;
        added += out.added;
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        break;
      }
      setProgress({ done: Math.min(all.length, i + 6), total: all.length });
    }
    setProgress(null);
    if (failed) setError(`${failed} files could not be read as photos and were skipped.`);
    if (added) setNote(`${added} photo${added === 1 ? '' : 's'} added. ${added === 1 ? 'It is' : 'They are'} waiting in Review.`);
    if (files.current) files.current.value = '';
    await load(true);
  }

  async function importFolder() {
    if (!folder.trim()) return;
    setBusy('folder');
    setError(null);
    setNote(null);
    try {
      const r = await fetch('/api/lab/pool', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ folder }) });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error);
      if (out.failed.length) setError(`${out.failed.length} files could not be read as photos and were skipped.`);
      setNote(`${out.added} photo${out.added === 1 ? '' : 's'} added. ${out.added === 1 ? 'It is' : 'They are'} waiting in Review.`);
      setFolder('');
      await load(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  const t = data?.totals;
  const publicSets = (data?.datasets ?? []).filter((d) => !d.local);
  const snap = data?.datasets.find((d) => d.local);
  const waiting = pool ? pool.byStatus.new + pool.byStatus.labelled : 0;
  const toLabelElsewhere = publicSets.reduce((n, d) => n + d.waitingPhotos, 0);

  return (
    <div className="animate-appear space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Data</h1>
          <p className="text-sm text-muted-foreground mt-1">The public datasets are ready to use. You can add two kinds of photos of your own: ones you upload, and ones people share from the app. Both are checked in Review before training can use them.</p>
        </div>
        <button type="button" onClick={() => void load(true)} className="h-9 px-3 rounded-xl border border-border bg-white text-xs font-bold flex items-center gap-1.5 shrink-0">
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

          <section>
            <div className="flex items-center justify-between gap-3 mb-2">
              <h2 className="text-sm font-black uppercase tracking-wide text-muted-foreground">Add your own photos</h2>
              {waiting > 0 && (
                <Link href="/review" className="h-9 px-3 rounded-xl bg-amber-500/15 text-amber-800 text-xs font-bold inline-flex items-center gap-1.5">
                  {waiting.toLocaleString()} waiting in Review <ArrowRight size={13} />
                </Link>
              )}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-3xl bg-white border border-border p-5 flex flex-col">
                <div className="flex items-center gap-3"><ImagePlus size={20} className="text-primary shrink-0" /><p className="font-black">Upload photos</p></div>
                <p className="text-sm text-muted-foreground mt-1">{pool ? `${pool.bySource.own.toLocaleString()} added so far` : '…'}</p>
                <p className="text-xs text-muted-foreground mt-2">Photos you took yourself, for example single items on the floor with several shots of each. Shots of the same item are found from the colours and the time, and stay together when the test photos are chosen.</p>
                <input ref={files} type="file" accept="image/*" multiple className="hidden" onChange={(e) => void upload(e.target.files)} />
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => files.current?.click()} disabled={!!progress || busy !== null}
                    className="h-10 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50">
                    {progress ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
                    {progress ? `Adding ${progress.done} of ${progress.total}…` : 'Choose photos'}
                  </button>
                </div>
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-xs font-bold text-muted-foreground flex items-center gap-1.5"><FolderInput size={13} /> Or add a whole folder on this computer</summary>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="C:\Users\you\Pictures\my-photos" aria-label="Folder on this computer"
                      className="h-10 flex-1 min-w-[12rem] rounded-xl border border-border bg-white px-3 text-sm" />
                    <button type="button" onClick={() => void importFolder()} disabled={busy !== null || !folder.trim()}
                      className="h-10 px-4 rounded-xl border border-border bg-white text-sm font-bold disabled:opacity-50">{busy === 'folder' ? 'Adding…' : 'Add every photo'}</button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">The time in each file name (IMG_20261122_135541) puts them in order.</p>
                </details>
              </div>

              <div className="rounded-3xl bg-white border border-border p-5 flex flex-col">
                <div className="flex items-center gap-3"><Smartphone size={20} className="text-primary shrink-0" /><p className="font-black">From app users</p></div>
                <p className="text-sm text-muted-foreground mt-1">
                  {pool ? `${pool.bySource.app.toLocaleString()} brought in so far` : '…'}{sync ? ` · checked ${when(sync.syncedAt)}` : ' · not checked yet'}
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  Scans from people who turned on both Photo Backup and AI Model Training. Photos whose label edits are not checked yet wait until you check them on <Link href="/review/edits" className="font-bold text-primary">App label edits</Link>.
                  {sync && sync.removed > 0 && ` ${sync.removed} photo${sync.removed === 1 ? ' was' : 's were'} removed because the person stopped sharing.`}
                </p>
                <div className="mt-4">
                  <button type="button" onClick={() => void checkApp()} disabled={busy !== null}
                    className="h-10 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50">
                    <RefreshCw size={14} className={busy === 'app' ? 'animate-spin' : ''} /> {busy === 'app' ? 'Checking…' : 'Check for new photos'}
                  </button>
                </div>
              </div>
            </div>
            {snap && pool && pool.total > 0 && (
              <p className="text-xs text-muted-foreground mt-2">
                SnapPick photos: {pool.byStatus.approved.toLocaleString()} approved · {waiting.toLocaleString()} waiting · {pool.byStatus.rejected.toLocaleString()} rejected.
              </p>
            )}
          </section>

          <section>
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
                  <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{d.about}</p>
                  {d.credit && <p className="text-[11px] text-muted-foreground mt-2">{d.credit}</p>}
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
