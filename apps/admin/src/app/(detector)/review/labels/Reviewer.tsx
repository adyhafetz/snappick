'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronLeft, RotateCcw, SkipForward } from 'lucide-react';
import { CLASSES } from '@/lib/lab/classes';
import type { Decision, ReviewItem } from '@/lib/lab/review';
import {
  applyRequest, confirmRequest, describeDecision, discardRequest, nextUndecided, undoRequest,
  type Choice, type DecisionRequest,
} from '@/lib/lab/review-actions';
import { CloseUp, PhotoView } from '@/components/lab/PhotoView';
import { parseBoxDecision } from '@/lib/lab/relabels';
import { cn } from '@/lib/utils';
import { BoxFixer } from './BoxFixer';

interface ListData {
  items: ReviewItem[];
  decisions: Record<string, Decision | null>;
  missing: number;
  title: string;
}

const CHOICES: { id: Choice; label: string; key: string }[] = [
  ...CLASSES.map((c, i) => ({ id: c as Choice, label: c, key: String(i + 1) })),
  { id: 'none', label: 'Nothing here', key: String(CLASSES.length + 1) },
];

function initialChoice(item: ReviewItem | undefined, d: Decision | null | undefined): Choice | null {
  if (!item) return null;
  if (d?.scope === 'boxes') return d.value === 'delete' ? 'none' : d.value === 'keep' ? item.preselect : (parseBoxDecision(d.value)?.cls ?? item.preselect);
  return item.preselect;
}

export function Reviewer({ listId }: { listId: string }) {
  const [data, setData] = useState<ListData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [busy, setBusy] = useState(false);
  // Fixing the boxes of the open photo (BoxFixer); saving reloads the list so every item shows the new boxes.
  const [fixing, setFixing] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let alive = true;
    fetch(`/api/lab/list?id=${encodeURIComponent(listId)}`)
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error ?? 'Could not load the list.');
        return body as ListData;
      })
      .then((d) => {
        if (!alive) return;
        setData(d);
        const first = d.items.findIndex((i) => !d.decisions[i.id]);
        setIndex(first >= 0 ? first : 0);
      })
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [listId, reloadTick]);

  const item = data?.items[index];
  const decision = item ? data?.decisions[item.id] ?? null : null;
  useEffect(() => setChoice(initialChoice(item, decision)), [item, decision]);

  // Load the next photos in the background (some are downloaded the first time they are opened).
  useEffect(() => {
    if (!data) return;
    for (let k = 1; k <= 2; k++) {
      const next = data.items[(index + k) % data.items.length];
      if (next) new window.Image().src = next.imageUrl;
    }
  }, [data, index]);

  const decided = useMemo(() => (data ? data.items.filter((i) => data.decisions[i.id]).length : 0), [data]);
  const allDone = !!data && data.items.length > 0 && decided === data.items.length;

  const send = useCallback(async (req: DecisionRequest | null, advance: boolean) => {
    if (!req || !data || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch('/api/lab/decision', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(req) });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error ?? 'Could not save.');
      const decisions = applyRequest(data.items, data.decisions, req);
      setData({ ...data, decisions });
      if (advance) {
        const next = nextUndecided(data.items, decisions, index);
        if (next >= 0) setIndex(next);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [data, busy, index]);

  const save = useCallback(() => item && send(confirmRequest(item, choice), true), [item, choice, send]);
  const skipPhoto = useCallback(() => item && send(discardRequest(item), true), [item, send]);
  const undo = useCallback(() => item && decision && send(undoRequest(item, decision), false), [item, decision, send]);
  const move = useCallback((step: number) => data && data.items.length && setIndex((i) => (i + step + data.items.length) % data.items.length), [data]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (fixing || e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.key === 'b' || e.key === 'B') && item?.boxes) { setFixing(true); e.preventDefault(); return; }
      const pick = CHOICES.find((c) => c.key === e.key);
      if (pick && item?.boxRef) { setChoice(pick.id); e.preventDefault(); }
      else if (e.key === 'Enter') { void save(); e.preventDefault(); }
      else if (e.key === 's' || e.key === 'S' || e.key === 'Delete') { void skipPhoto(); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { move(-1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { move(1); e.preventDefault(); }
      else if (e.key === 'u' || e.key === 'U') { void undo(); e.preventDefault(); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, save, skipPhoto, undo, move, fixing]);

  if (fixing && item?.boxes) {
    return (
      <div className="animate-appear">
        <BoxFixer key={item.id} item={item} onCancel={() => setFixing(false)} onSaved={() => { setFixing(false); setReloadTick((t) => t + 1); }} />
      </div>
    );
  }

  return (
    <div className="animate-appear">
      {error && <p className="mb-3 rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {!data && !error && <p className="text-sm text-muted-foreground">Loading…</p>}
      {data && data.items.length === 0 && <p className="text-sm text-muted-foreground">Nothing in this list.</p>}

      {data && item && (
        // Fills one screen: the photo shrinks to fit, the side column scrolls only on very small screens.
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:h-[calc(100vh-6.5rem)]">
          <div className="min-h-0 flex">
            <PhotoView item={item} className="max-h-[60vh] lg:max-h-[calc(100vh-6.5rem)]" />
          </div>

          <div className="flex flex-col gap-2.5 min-h-0 lg:overflow-y-auto">
            <div>
              <div className="flex items-center justify-between gap-2">
                <Link href="/review/labels" className="inline-flex items-center gap-0.5 text-xs font-bold text-muted-foreground hover:text-foreground">
                  <ChevronLeft size={14} /> Back
                </Link>
                <span className="text-xs font-bold text-muted-foreground">{allDone ? 'All done' : `${decided} of ${data.items.length} done`}</span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-secondary overflow-hidden">
                <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${(decided / data.items.length) * 100}%` }} />
              </div>
              {data.missing > 0 && <p className="mt-1 text-xs text-amber-700">{data.missing} photos are not on this computer.</p>}
            </div>

            <CloseUp item={item} className="w-44 mx-auto" />

            <div className="text-center">
              <p className="text-sm font-black">{item.labelText}</p>
              {item.suggestion && <p className="text-xs text-muted-foreground">Model says: {item.suggestion.cls || 'nothing'}</p>}
              <p className={cn('text-xs font-bold', decision ? 'text-primary' : 'text-muted-foreground')}>{describeDecision(decision)}</p>
            </div>

            {item.boxRef && (
              <div className="grid grid-cols-2 gap-1.5">
                {CHOICES.map((c) => (
                  <button key={c.id} type="button" onClick={() => setChoice(c.id)}
                    className={cn('h-8 px-2.5 rounded-lg text-xs font-bold border capitalize text-left transition-colors',
                      choice === c.id ? 'bg-primary text-white border-primary' : 'bg-white border-border hover:bg-secondary',
                      item.suggestion?.cls === c.id && choice !== c.id && 'border-dashed border-primary')}>
                    <span className="opacity-50 mr-1.5">{c.key}</span>{c.label}
                  </button>
                ))}
              </div>
            )}

            {item.boxes && (
              <button type="button" onClick={() => setFixing(true)} title="Move, resize, delete or add boxes on this photo (B)"
                className="h-9 rounded-xl border border-primary/40 bg-primary/5 text-primary text-xs font-bold hover:bg-primary/10">
                Fix boxes{item.draft ? ` · ${item.draft.by} has a draft` : ''} (B)
              </button>
            )}

            <div className="flex gap-2">
              <button type="button" onClick={() => void skipPhoto()} disabled={busy} title="Not sure? Skip it and it won't be used (S)"
                className="h-10 px-3 shrink-0 rounded-xl border border-border bg-white text-xs font-bold flex items-center gap-1.5 text-muted-foreground hover:text-destructive disabled:opacity-50">
                <SkipForward size={14} /> Skip
              </button>
              <button type="button" onClick={() => void save()} disabled={busy || (!!item.boxRef && !choice)}
                className="flex-1 h-10 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center justify-center gap-1.5 disabled:opacity-50">
                <Check size={15} />
                {item.boxRef ? `Save${choice ? `: ${choice === 'none' ? 'nothing here' : choice}` : ''}` : 'Keep photo'}
              </button>
            </div>

            <div className="flex items-center justify-between text-xs">
              <button type="button" onClick={() => move(-1)} className="flex items-center gap-1 font-bold text-muted-foreground hover:text-foreground"><ArrowLeft size={14} /> Previous</button>
              <button type="button" onClick={() => void undo()} disabled={!decision || busy} className="flex items-center gap-1 font-bold text-muted-foreground hover:text-foreground disabled:opacity-40"><RotateCcw size={13} /> Undo</button>
              <button type="button" onClick={() => move(1)} className="flex items-center gap-1 font-bold text-muted-foreground hover:text-foreground">Next <ArrowRight size={14} /></button>
            </div>
            <p className="text-[11px] text-muted-foreground text-center">Keys: 1–{CHOICES.length} pick · B fix boxes · Enter save · S skip · ← → move · U undo</p>
          </div>
        </div>
      )}
    </div>
  );
}
