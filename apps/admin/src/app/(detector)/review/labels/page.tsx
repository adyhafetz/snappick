'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Reviewer } from './Reviewer';
import type { QueueSummary } from '@/lib/lab/server/overview';

function Lists() {
  const [lists, setLists] = useState<QueueSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    fetch('/api/lab/lists')
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) setError(body.error);
        else setLists(body.lists);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  return (
    <div className="animate-appear space-y-5">
      <h1 className="text-2xl font-black tracking-tight">Dataset labels</h1>
      {error && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {!lists && !error && <p className="text-sm text-muted-foreground">Loading…</p>}
      {lists && lists.length === 0 && (
        <p className="text-sm text-muted-foreground">Nothing to label. Download a dataset on the <Link className="underline" href="/data">Data</Link> page first.</p>
      )}
      {lists && lists.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {lists.map((l) => (
            <Link key={l.id} href={`/review/labels?list=${encodeURIComponent(l.id)}`} className="rounded-3xl bg-white border border-border p-5 hover:border-primary/40 transition-colors">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-muted-foreground">{l.dataset ?? 'After training'}</p>
                {l.total > 0 && l.decided === l.total && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">Done</span>}
              </div>
              <p className="font-black mt-0.5">{l.title}</p>
              <p className="text-sm text-muted-foreground mt-3">{(l.total - l.decided).toLocaleString()} left of {l.total.toLocaleString()}</p>
              <div className="mt-2 h-2 rounded-full bg-secondary overflow-hidden">
                <div className="h-full bg-primary" style={{ width: `${l.total ? (l.decided / l.total) * 100 : 0}%` }} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function LabelPage() {
  const list = useSearchParams().get('list');
  return list ? <Reviewer key={list} listId={list} /> : <Lists />;
}

export default function Page() {
  return (
    <>
      <Link href="/review" className="inline-block mb-4 text-xs font-bold text-muted-foreground hover:text-foreground">← Review</Link>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
        <LabelPage />
      </Suspense>
    </>
  );
}
