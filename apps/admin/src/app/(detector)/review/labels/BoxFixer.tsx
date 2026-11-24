'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Trash2, X } from 'lucide-react';
import { BoxEditor } from '@/components/lab/BoxEditor';
import { CLASSES, CLASS_NAMES } from '@/lib/lab/classes';
import type { Box as TupleBox, PhotoItem } from '@/lib/lab/own-photos';
import { CLASS_COLORS } from '@/lib/lab/preprocess';
import type { Box, ReviewItem } from '@/lib/lab/review';
import { cn } from '@/lib/utils';

type EditItem = PhotoItem & { ref: string | null };
const tuple = (b: Box): TupleBox => [b.x1, b.y1, b.x2, b.y2];

/**
 * Edit all the boxes of one dataset photo: move or resize a box, change its class, delete it, draw a missing one. Saving records
 * only what differs from the dataset (moved and deleted boxes, added boxes) in ml/relabels. The model's box and an AI draft are
 * shown as dashed outlines; nothing is recorded until Save.
 */
export function BoxFixer({ item, onCancel, onSaved }: { item: ReviewItem; onCancel: () => void; onSaved: () => void }) {
  const initial = useMemo<EditItem[]>(() => (item.boxes ?? []).map((b) => ({ ref: b.ref, cls: b.cls, box: tuple(b.box) })), [item]);
  const [items, setItems] = useState<EditItem[]>(initial);
  const [sel, setSel] = useState<number | null>(() => {
    const i = initial.findIndex((b) => b.ref && b.ref === item.boxRef);
    return i >= 0 ? i : null;
  });
  const [cls, setCls] = useState<PhotoItem['cls']>(item.suggestion?.cls || item.preselect || 'plastic');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const targetIndex = items.findIndex((b) => b.ref && b.ref === item.boxRef);
  const dirty = JSON.stringify(items) !== JSON.stringify(initial);
  const draft = item.draft ?? null;

  function pickClass(k: PhotoItem['cls']) {
    setCls(k);
    if (sel !== null) setItems((cur) => cur.map((it, i) => (i === sel ? { ...it, cls: k } : it)));
  }
  function deleteBox() {
    if (sel === null) return;
    setItems((cur) => cur.filter((_, i) => i !== sel));
    setSel(null);
  }
  function addModelBox() {
    const c = item.suggestion?.cls || cls;
    setItems((cur) => [...cur, { ref: null, cls: c, box: tuple(item.target) }]);
    setSel(items.length);
    setCls(c);
  }
  function acceptDraft() {
    if (!draft) return;
    if (draft.kind === 'add' && draft.box && draft.cls) {
      const c = draft.cls, b = tuple(draft.box);
      setItems((cur) => [...cur, { ref: null, cls: c, box: b }]);
      setSel(items.length);
      setCls(c);
    } else if (draft.kind === 'move' && draft.box && targetIndex >= 0) {
      const b = tuple(draft.box), c = draft.cls;
      setItems((cur) => cur.map((it, i) => (i === targetIndex ? { ...it, box: b, cls: c ?? it.cls } : it)));
      setSel(targetIndex);
    } else if (draft.kind === 'delete' && targetIndex >= 0) {
      setItems((cur) => cur.filter((_, i) => i !== targetIndex));
      setSel(null);
    }
  }

  async function save() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const after = items.map((b) => ({ ref: b.ref, cls: b.cls, box: { x1: b.box[0], y1: b.box[1], x2: b.box[2], y2: b.box[3] } }));
      const r = await fetch('/api/lab/boxes', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataset: item.source, photoRef: item.photoRef, boxRef: item.boxRef, after }),
      });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error ?? 'Could not save.');
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= CLASSES.length) { pickClass(CLASSES[n - 1]); e.preventDefault(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { deleteBox(); e.preventDefault(); }
      else if (e.key === 'Enter') { void save(); e.preventDefault(); }
      else if (e.key === 'Escape') { onCancel(); e.preventDefault(); }
      else if ((e.key === 'a' || e.key === 'A') && draft) { acceptDraft(); e.preventDefault(); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const ghosts = [
    ...(item.boxRef ? [] : [{ box: tuple(item.target), label: `Model: ${item.suggestion?.cls || 'item'}`, color: '#fbbf24' }]),
    ...(draft?.box ? [{ box: tuple(draft.box), label: `Draft (${draft.by}): ${draft.kind}${draft.cls ? ' ' + draft.cls : ''}`, color: '#ffffff' }] : []),
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:h-[calc(100vh-6.5rem)]">
      <div className="min-h-0 flex items-center justify-center rounded-2xl bg-white border border-border p-2 overflow-hidden">
        <BoxEditor key={item.id} src={item.imageUrl} items={items} sel={sel} defaultCls={cls} ghosts={ghosts}
          maxHeight={typeof window === 'undefined' ? 600 : Math.max(240, window.innerHeight - 170)}
          onChange={(next, nextSel) => { setItems(next as EditItem[]); setSel(nextSel); if (nextSel !== null && next[nextSel]) setCls(next[nextSel].cls); }} />
      </div>

      <div className="flex flex-col gap-2.5 min-h-0 lg:overflow-y-auto">
        <p className="text-sm font-black">Fix the boxes of this photo</p>
        <p className="text-xs text-muted-foreground">Drag on the photo to draw a box, drag a corner to resize, drag the tag to move. Only changes are saved.</p>
        {item.labelText && <p className="text-xs font-bold">{item.labelText}</p>}

        {draft && (
          <div className="rounded-xl bg-secondary/60 px-2.5 py-2 text-xs space-y-1">
            <p><span className="font-bold">{draft.by} suggests:</span> {draft.kind}{draft.cls ? ` ${CLASS_NAMES[draft.cls]}` : ''}{draft.confidence ? ` (${draft.confidence})` : ''}</p>
            {draft.note && <p className="text-muted-foreground">{draft.note}</p>}
            <button type="button" onClick={acceptDraft} className="h-7 px-2 rounded-md bg-white border border-border font-bold hover:border-primary/40">Use draft (A)</button>
          </div>
        )}
        {!item.boxRef && (
          <button type="button" onClick={addModelBox} className="h-8 px-2.5 rounded-lg border border-dashed border-amber-500 text-xs font-bold text-left hover:bg-amber-50">
            Add the model&apos;s box{item.suggestion?.cls ? ` (${CLASS_NAMES[item.suggestion.cls]})` : ''}
          </button>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          {CLASSES.map((k, i) => {
            const active = (sel !== null ? items[sel]?.cls : cls) === k;
            return (
              <button key={k} type="button" onClick={() => pickClass(k)}
                className={cn('h-8 px-2 rounded-lg border text-xs font-bold flex items-center gap-1.5 text-left', active ? 'text-white border-transparent' : 'border-border bg-white hover:border-primary/40')}
                style={active ? { background: CLASS_COLORS[k] } : undefined}>
                <span className="opacity-60">{i + 1}</span><span className="truncate">{CLASS_NAMES[k]}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{items.length} box{items.length === 1 ? '' : 'es'}{dirty ? ' · changed' : ''}</span>
          {sel !== null && <button type="button" onClick={deleteBox} className="font-bold hover:text-destructive inline-flex items-center gap-1"><Trash2 size={11} /> Delete box</button>}
        </div>

        {error && <p className="rounded-xl bg-destructive/10 border border-destructive/20 px-2.5 py-2 text-xs font-semibold text-destructive">{error}</p>}

        <div className="flex gap-2 mt-auto">
          <button type="button" onClick={onCancel} disabled={busy} className="h-10 px-3 rounded-xl border border-border bg-white text-xs font-bold flex items-center gap-1.5 text-muted-foreground disabled:opacity-50"><X size={14} /> Cancel</button>
          <button type="button" onClick={() => void save()} disabled={busy}
            className="flex-1 h-10 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center justify-center gap-1.5 disabled:opacity-50">
            <Check size={15} /> {dirty ? 'Save boxes' : 'Boxes are fine'}
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground text-center">Keys: 1–6 class · Del delete box · Enter save · Esc cancel{draft ? ' · A use draft' : ''}</p>
      </div>
    </div>
  );
}
