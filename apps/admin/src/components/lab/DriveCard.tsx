'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Cloud, Download, ExternalLink, Upload } from 'lucide-react';

interface Status {
  configured: boolean;
  connected: boolean;
  email?: string | null;
  folderUrl?: string;
  total?: number;
  waiting?: number;
  skipped?: number;
  error?: string;
}

const button = 'h-10 px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50';
const secondary = `${button} border border-border bg-white hover:border-primary/40`;

/** The owner's Google Drive folder snappick/images: connect, upload photos, and add the new ones to Review. */
export function DriveCard({ onAdded }: { onAdded: () => void | Promise<void> }) {
  const [s, setS] = useState<Status | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/drive');
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      setS(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    // The result of connecting comes back in the address; show it once, then tidy the address.
    const q = new URLSearchParams(window.location.search);
    if (q.get('drive') === 'connected') setNote('Google Drive is connected.');
    if (q.get('drive') === 'error') setError(q.get('message') ?? 'The Google connection failed.');
    if (q.has('drive')) window.history.replaceState(null, '', window.location.pathname);
    void load();
  }, [load]);

  async function run(name: string, work: () => Promise<string>) {
    setBusy(name);
    setError(null);
    setNote(null);
    try {
      setNote(await work());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
      await load();
      await onAdded();
    }
  }

  async function send(body: unknown) {
    const r = await fetch('/api/drive', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error);
    return data;
  }

  const importNew = () =>
    run('import', async () => {
      const d = (await send({ action: 'import' })) as { added: number; failed: string[]; left: number };
      return `${d.added} added, waiting in Review.${d.failed.length ? ` ${d.failed.length} could not be read.` : ''}${d.left ? ` ${d.left} still in Drive: press again.` : ''}`;
    });

  const upload = (files: File[]) =>
    run('upload', async () => {
      // Oldest first, one request each: photos of one item are grouped by the order they were taken.
      const ordered = [...files].sort((a, b) => a.lastModified - b.lastModified);
      const failed: string[] = [];
      for (const [i, file] of ordered.entries()) {
        setNote(`Uploading ${i + 1} of ${ordered.length}…`);
        const form = new FormData();
        form.set('photo', file);
        form.set('takenAt', String(file.lastModified));
        const r = await fetch('/api/drive/upload', { method: 'POST', body: form });
        if (!r.ok) failed.push(`${file.name}: ${((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'failed'}`);
      }
      if (failed.length) setError(failed.slice(0, 3).join(' · '));
      return `${ordered.length - failed.length} of ${ordered.length} uploaded to Drive, waiting in Review.`;
    });

  const disconnectNow = () => {
    if (!window.confirm('Disconnect Google Drive? The photos stay in your Drive and in Review.')) return;
    void run('disconnect', async () => {
      await send({ action: 'disconnect' });
      return 'Google Drive is disconnected.';
    });
  };

  return (
    <div className="rounded-3xl bg-white border border-border p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-black uppercase tracking-wide text-muted-foreground flex items-center gap-2"><Cloud size={14} /> Google Drive</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {!s ? 'Loading…'
              : !s.configured ? 'Not set up on this admin: add the Drive client ID and secret to its settings.'
              : !s.connected ? 'Connect your Drive to keep your own photos in snappick/images.'
              : s.error ? s.error
              : `${s.email ?? 'Connected'} · snappick/images holds ${s.total} ${s.total === 1 ? 'file' : 'files'}, ${s.waiting} new.${s.skipped ? ` ${s.skipped} are not JPEG, PNG or WebP under 25 MB.` : ''}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {s?.configured && !s.connected && (
            // A full page visit, not a client-side one: Google shows its own screen.
            // eslint-disable-next-line @next/next/no-html-link-for-pages
            <a href="/api/drive/connect" className={`${button} bg-primary text-white hover:bg-primary-dark`}>Connect Google Drive</a>
          )}
          {s?.connected && (
            <>
              {s.folderUrl && <a href={s.folderUrl} target="_blank" rel="noopener noreferrer" className={secondary}><ExternalLink size={15} /> Open in Drive</a>}
              <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden
                onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) void upload(files); }} />
              <button type="button" disabled={busy !== null} onClick={() => input.current?.click()} className={secondary}><Upload size={15} /> {busy === 'upload' ? 'Uploading…' : 'Upload photos'}</button>
              <button type="button" disabled={busy !== null || !s.waiting} onClick={() => void importNew()} className={`${button} bg-primary text-white hover:bg-primary-dark`}><Download size={15} /> {busy === 'import' ? 'Adding…' : 'Add new from Drive'}</button>
              <button type="button" disabled={busy !== null} onClick={disconnectNow} className="h-10 px-2 text-xs font-bold text-muted-foreground hover:text-destructive">Disconnect</button>
            </>
          )}
        </div>
      </div>
      {error && <p role="alert" className="mt-3 rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {note && <p className="mt-3 rounded-2xl bg-primary/10 border border-primary/20 p-3 text-sm font-semibold text-primary">{note}</p>}
    </div>
  );
}
