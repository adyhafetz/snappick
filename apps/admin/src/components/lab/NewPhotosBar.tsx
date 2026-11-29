'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { CountUp } from '@/components/CountUp';

/** Photos worth having before the next detector is trained (a guide for the bar below, not enforced anywhere). */
export const PHOTO_TARGET = 200;

export interface PhotoCounts {
  /** Photos in the Google Drive folder that were not added yet. */
  inDrive: number;
  /** Photos shared by app users that were not brought in yet. */
  fromApp: number;
  /** Photos already added (waiting, labelled or approved; not rejected). */
  added: number;
  /** Added photos not yet approved or rejected: what Review calls Waiting. */
  waiting: number;
}

/** The numbers of the bar, from the local admin routes. ok is false when they cannot be asked (for example on a hosted admin). */
export function usePhotoCounts(): { counts: PhotoCounts | null; ok: boolean; reload: () => Promise<void> } {
  const [counts, setCounts] = useState<PhotoCounts | null>(null);
  const [ok, setOk] = useState(true);
  const reload = useCallback(async () => {
    try {
      const [p, c, d] = await Promise.all([fetch('/api/lab/pool'), fetch('/api/lab/community'), fetch('/api/drive')]);
      if (!p.ok) throw new Error('pool');
      const pool = await p.json();
      const app = c.ok ? await c.json() : { pending: null };
      const drive = d.ok ? await d.json() : {};
      setCounts({
        inDrive: drive.waiting ?? 0,
        fromApp: app.pending ?? 0,
        added: pool.counts.total - pool.counts.byStatus.rejected,
        waiting: pool.counts.byStatus.new + pool.counts.byStatus.labelled,
      });
      setOk(true);
    } catch {
      setOk(false);
    }
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  return { counts, ok, reload };
}

/**
 * One bar for every photo that could go into the next detector: the ones waiting in Google Drive, the ones app users
 * shared and the ones already added. On Overview the whole bar opens the Photos page; on the Photos page it carries the buttons.
 */
export function NewPhotosBar({ counts, href, actions }: { counts: PhotoCounts; href?: string; actions?: React.ReactNode }) {
  const total = counts.inDrive + counts.fromApp + counts.added;
  const progress = Math.min(100, Math.round((total / PHOTO_TARGET) * 100));
  const parts = [
    counts.inDrive ? `${counts.inDrive} new in Drive` : null,
    counts.fromApp ? `${counts.fromApp} from app users` : null,
    counts.added ? `${counts.added} added` : null,
  ].filter(Boolean);
  const body = (
    <Card className="p-5 rounded-3xl bg-white border border-border/80 shadow-xs">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Photos for the next detector</div>
          <div className="text-2xl font-black text-[#183e48] tracking-tight mt-1">
            <CountUp value={total} />
            <span className="text-muted-foreground font-bold text-base"> of {PHOTO_TARGET} suggested</span>
          </div>
          {parts.length > 0 && <div className="text-xs text-muted-foreground mt-1">{parts.join(' · ')}</div>}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : <ChevronRight size={16} className="text-[#8a9ea0] mb-1" />}
      </div>
      <div className="w-full h-2.5 rounded-full bg-[#e8efe9] overflow-hidden">
        <div className="h-full rounded-full bg-primary transition-[width] duration-500 ease-brand" style={{ width: `${progress}%` }} />
      </div>
    </Card>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}
