'use client';

import { useCallback, useEffect, useState } from 'react';

export interface DriveStatus {
  configured: boolean;
  connected: boolean;
  email?: string | null;
  folderUrl?: string;
  total?: number;
  waiting?: number;
  skipped?: number;
  error?: string;
}

export interface DriveImport {
  added: number;
  failed: string[];
  left: number;
}

async function send<T>(body: unknown): Promise<T> {
  const r = await fetch('/api/drive', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error);
  return data as T;
}

/** The owner's Google Drive folder snappick/images, where our own photos come from. */
export function useDrive() {
  const [status, setStatus] = useState<DriveStatus | null>(null);

  const reload = useCallback(async () => {
    try {
      const r = await fetch('/api/drive');
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      setStatus(body);
    } catch (e) {
      setStatus({ configured: true, connected: false, error: e instanceof Error ? e.message : String(e) });
    }
  }, []);
  useEffect(() => { void reload(); }, [reload]);

  /** Brings in every new photo, a batch at a time. */
  const importAll = useCallback(async (): Promise<DriveImport> => {
    const total: DriveImport = { added: 0, failed: [], left: 0 };
    for (let i = 0; i < 20; i++) {
      const batch = await send<DriveImport>({ action: 'import' });
      total.added += batch.added;
      total.failed = batch.failed;
      total.left = batch.left;
      if (!batch.left || !batch.added) break;
    }
    return total;
  }, []);

  /** Saves photos to Drive, one request each, oldest first (photos of one item are grouped by the order they were taken). */
  const upload = useCallback(async (files: File[], progress: (done: number, of: number) => void) => {
    const ordered = [...files].sort((a, b) => a.lastModified - b.lastModified);
    const failed: string[] = [];
    for (const [i, file] of ordered.entries()) {
      progress(i + 1, ordered.length);
      const form = new FormData();
      form.set('photo', file);
      form.set('takenAt', String(file.lastModified));
      const r = await fetch('/api/drive/upload', { method: 'POST', body: form });
      if (!r.ok) failed.push(`${file.name}: ${((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'failed'}`);
    }
    return { uploaded: ordered.length - failed.length, of: ordered.length, failed };
  }, []);

  const disconnect = useCallback(() => send<DriveStatus>({ action: 'disconnect' }), []);

  return { status, reload, importAll, upload, disconnect };
}
