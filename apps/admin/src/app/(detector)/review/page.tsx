'use client';

import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, RotateCcw, Trash2, X } from 'lucide-react';
import { BoxEditor } from '@/components/lab/BoxEditor';
import { CLASS_COLORS, CLASS_NAMES } from '@/lib/lab/classes';
import { mergeServerItems } from '@/lib/lab/merge-items';
import type { LabelledBy, OwnPhoto, PhotoItem, PhotoStatus } from '@/lib/lab/own-photos';
import type { PoolCounts } from '@/lib/lab/server/pool';
import { SnapBotMark } from '@/components/lab/SnapBotMark';
import { cn } from '@/lib/utils';

interface PoolData { classes: string[]; photos: OwnPhoto[]; counts: PoolCounts }
type StatusFilter = 'waiting' | PhotoStatus;

const urlFor = (stem: string) => `/api/lab/image?dataset=snappick-photos&ref=${encodeURIComponent(`images/${stem}.jpg`)}`;
const BY: Record<LabelledBy, string> = { me: 'you', ai: 'AI', claude: 'Claude', app: 'the app' };
const STATUS_TEXT: Record<PhotoStatus, string> = { new: 'To label', labelled: 'Labelled', approved: 'Approved', rejected: 'Rejected' };
const STATUS_STYLE: Record<PhotoStatus, string> = {
  new: 'bg-amber-500 text-white', labelled: 'bg-sky-600 text-white', approved: 'bg-primary text-white', rejected: 'bg-black/60 text-white',
};
const same = (a: PhotoItem[], b: PhotoItem[]) => JSON.stringify(a) === JSON.stringify(b);

/** Makes an element as tall as the space left on the screen below it, so the whole page fits without scrolling. */
function useFitHeight(): [React.RefObject<HTMLDivElement | null>, number | null] {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    function fit() {
      if (!ref.current) return;
      if (window.innerWidth < 1024) { setHeight(null); return; }
      setHeight(Math.max(440, Math.floor(window.innerHeight - ref.current.getBoundingClientRect().top - 24)));
    }
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return [ref, height];
}

/** The height of an element, kept up to date, for sizing the photo to its frame. */
function useHeight(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(0);
  const attach = useCallback(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setH(el.clientHeight));
    ro.observe(el);
    setH(el.clientHeight);
    return () => ro.disconnect();
  }, []);
  // The frame only exists once a photo is open, so look for it after every render until it is found.
  const seen = useRef<HTMLDivElement | null>(null);
  const stop = useRef<(() => void) | undefined>(undefined);
  useLayoutEffect(() => {
    if (ref.current !== seen.current) {
      stop.current?.();
      seen.current = ref.current;
      stop.current = attach();
    }
  });
  useEffect(() => () => stop.current?.(), []);
  return [ref, h];
}

export default function InboxPage() {
  const [data, setData] = useState<PoolData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>('waiting');
  const [stem, setStem] = useState<string | null>(null);
  const [items, setItems] = useState<PhotoItem[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [cls, setCls] = useState<PhotoItem['cls']>('plastic');
  const [whole, setWhole] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  // Two-step buttons instead of browser pop-ups, which some embedded browsers swallow.
  const [confirming, setConfirming] = useState<'all' | 'remove' | null>(null);
  const [rootRef, fitHeight] = useFitHeight();
  const [stageRef, stageHeight] = useHeight();

  const apply = useCallback((body: Partial<PoolData> & Pick<PoolData, 'photos' | 'counts'>) => setData((prev) => ({ classes: body.classes ?? prev?.classes ?? [], photos: body.photos, counts: body.counts })), []);
  const load = useCallback(async () => {
    const r = await fetch('/api/lab/pool');
    const body = await r.json();
    if (!r.ok) setError(body.error);
    else apply(body);
  }, [apply]);
  useEffect(() => { void load(); }, [load]);

  const photos = useMemo(() => data?.photos ?? [], [data]);
  const list = useMemo(() => photos.filter((p) => (filter === 'waiting' ? p.status === 'new' || p.status === 'labelled' : p.status === filter)), [photos, filter]);
  const photo = photos.find((p) => p.stem === stem) ?? null;
  const index = list.findIndex((p) => p.stem === stem);

  // Keep a photo of the list open: the first one when nothing (or something no longer in the list) is open.
  useEffect(() => {
    if (!list.length) { if (stem !== null && !photo) setStem(null); return; }
    if (!stem || (!list.some((p) => p.stem === stem) && !photo)) setStem(list[0].stem);
  }, [list, stem, photo]);

  // Opening another photo loads its boxes; a photo with none starts with the class of the previous shot of the same item.
  // When the saved boxes of the open photo change (an item put back, a suggestion taken), the screen follows.
  const saved = useRef<{ stem: string; items: PhotoItem[] } | null>(null);
  const savedKey = photo ? JSON.stringify(photo.items) : '';
  useEffect(() => {
    if (!photo) { saved.current = null; setItems([]); setSel(null); return; }
    const before = saved.current;
    saved.current = { stem: photo.stem, items: photo.items };
    if (before?.stem === photo.stem) {
      setItems((cur) => mergeServerItems(cur, before.items, photo.items));
      setSel(null);
      return;
    }
    const prev = photos.filter((p) => p.group === photo.group && p.stem !== photo.stem && p.items.length).slice(-1)[0];
    setItems(photo.items.map((i) => ({ ...i })));
    setSel(photo.items.length ? 0 : null);
    setCls(photo.items[0]?.cls ?? prev?.items[0]?.cls ?? 'plastic');
  }, [photo?.stem, savedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = !!photo && !same(items, photo.items);

  function edit(next: PhotoItem[], nextSel: number | null) {
    setItems(next);
    setSel(nextSel);
    if (nextSel !== null && next[nextSel]) setCls(next[nextSel].cls);
  }
  function pickClass(k: PhotoItem['cls']) {
    setCls(k);
    if (sel !== null) setItems((cur) => cur.map((it, i) => (i === sel ? { ...it, cls: k } : it)));
  }
  function deleteBox() {
    if (sel === null) return;
    setItems((cur) => cur.filter((_, i) => i !== sel));
    setSel(null);
  }

  async function call(label: string, url: string, method: string, body: unknown): Promise<PoolData | null> {
    setBusy(label);
    setError(null);
    setNote(null);
    try {
      const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error);
      apply(out);
      return out;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return null;
    } finally {
      setBusy(null);
    }
  }

  const nextStem = () => list[index + 1]?.stem ?? list[index - 1]?.stem ?? null;

  async function approve() {
    if (!photo || !items.length) return;
    const go = nextStem();
    const change: Record<string, unknown> = { stem: photo.stem, status: 'approved' };
    if (dirty) {
      change.items = items;
      // One item whose class changed: the same class goes to the other shots of the item, if asked.
      if (whole && items.length === 1 && photo.items.length === 1 && items[0].cls !== photo.items[0].cls) { change.cls = items[0].cls; change.wholeGroup = true; }
    }
    if (await call('approve', '/api/lab/pool', 'PUT', change)) setStem(go);
  }
  /** Saves changed boxes of an approved photo. It goes back to Waiting, to be approved again. */
  async function saveChanges() {
    if (!photo) return;
    const go = nextStem();
    if (await call('save', '/api/lab/pool', 'PUT', { stem: photo.stem, items })) setStem(go);
  }
  async function reject() {
    if (!photo) return;
    const go = nextStem();
    if (await call('reject', '/api/lab/pool', 'PUT', { stem: photo.stem, status: 'rejected' })) setStem(go);
  }
  async function restore() {
    if (photo) await call('restore', '/api/lab/pool', 'PUT', { stem: photo.stem, status: 'new' });
  }
  async function remove() {
    if (!photo) return;
    setConfirming(null);
    const go = nextStem();
    if (await call('remove', '/api/lab/pool', 'DELETE', { stem: photo.stem })) setStem(go);
  }
  async function setSameItem(sameItem: boolean) {
    if (photo) await call('item', '/api/lab/pool', 'PUT', { stem: photo.stem, newItem: !sameItem });
  }
  function useAi() {
    const ai = photo?.ai;
    if (!ai?.cls) return;
    if (!items.length && ai.box) { setItems([{ cls: ai.cls, box: ai.box }]); setSel(0); setCls(ai.cls); }
    else pickClass(ai.cls);
  }

  async function askAi(stems: string[] | 'all') {
    setBusy('ai');
    setError(null);
    setNote(null);
    try {
      const r = await fetch('/api/lab/pool/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(stems === 'all' ? { all: true } : { stems }) });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error);
      apply(out);
      const failed = out.failed as { stem: string; error: string }[];
      if (out.asked) setNote(`SnapBot looked at ${out.asked} photo${out.asked === 1 ? '' : 's'}. Check its suggestions before you approve.`);
      if (failed.length) setError(`${failed.length} could not be labelled: ${failed[0].error}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function approveAll() {
    setConfirming(null);
    const out = await call('approve-all', '/api/lab/pool', 'PUT', { approveWaiting: {} });
    if (out) setNote(`${(out as unknown as { approved: number }).approved} photos approved.`);
  }

  // Keys: 1-6 pick the class, Delete removes the selected box, Enter approves, arrows move between photos.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (!data || !photo || tag === 'INPUT' || tag === 'SELECT') return;
      const n = Number(e.key);
      if (n >= 1 && n <= data.classes.length) pickClass(data.classes[n - 1] as PhotoItem['cls']);
      else if (e.key === 'Delete' || e.key === 'Backspace') deleteBox();
      else if (e.key === 'Enter' && photo.status !== 'approved' && items.length) void approve();
      else if (e.key === 'ArrowRight') setStem(list[Math.min(list.length - 1, index + 1)]?.stem ?? null);
      else if (e.key === 'ArrowLeft') setStem(list[Math.max(0, index - 1)]?.stem ?? null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const c = data?.counts;
  const waiting = c ? c.byStatus.new + c.byStatus.labelled : 0;
  const approvable = photos.filter((p) => p.status === 'labelled' && p.items.length && !p.edits?.length && !p.removed?.length).length;
  const withChanges = photos.filter((p) => p.status === 'labelled' && (p.edits?.length || p.removed?.length)).length;
  const askable = photos.filter((p) => p.source === 'own' && p.status !== 'rejected' && !p.ai).length;
  const prev = index > 0 ? list[index - 1] : undefined;
  const sameAsPrevious = !!photo && !!prev && prev.group === photo.group && prev.source === photo.source;
  const shots = photo ? photos.filter((p) => p.group === photo.group).length : 0;
  const askOk = photo?.source === 'own';
  const aiDiffers = !!photo?.ai?.cls && (sel === null ? true : photo.ai.cls !== items[sel]?.cls);

  const FILTERS: { id: StatusFilter; label: string; n: number }[] = c ? [
    { id: 'waiting', label: 'Waiting', n: waiting },
    { id: 'approved', label: 'Approved', n: c.byStatus.approved },
    { id: 'rejected', label: 'Rejected', n: c.byStatus.rejected },
  ] : [];

  return (
    <div ref={rootRef} style={fitHeight ? { height: fitHeight } : undefined} className="flex flex-col gap-3 animate-appear">
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" onClick={() => setFilter(f.id)}
            className={cn('h-9 px-3 rounded-xl border text-sm font-bold', filter === f.id ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-white text-muted-foreground hover:text-foreground')}>
            {f.label} <span className="tabular-nums opacity-70">{f.n}</span>
          </button>
        ))}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void askAi('all')} disabled={busy !== null || askable === 0}
            className="h-9 px-3 rounded-xl border border-border bg-white text-sm font-bold flex items-center gap-2 hover:border-primary/40 disabled:opacity-50">
            {busy === 'ai' ? <Loader2 size={14} className="animate-spin" /> : <SnapBotMark size={16} />} Ask SnapBot {askable || ''}
          </button>
          {confirming === 'all' ? (
            <span className="flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/5 pl-3 pr-1 h-9 text-sm font-bold">
              Approve {approvable}?
              <button type="button" onClick={() => void approveAll()} disabled={busy !== null} className="h-7 px-3 rounded-lg bg-primary text-white text-xs font-bold disabled:opacity-50">Yes</button>
              <button type="button" onClick={() => setConfirming(null)} className="h-7 px-2 rounded-lg text-xs font-bold text-muted-foreground">No</button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirming('all')} disabled={busy !== null || approvable === 0}
              title={withChanges ? `${withChanges} with a user's label changes are left out: check those one by one.` : undefined}
              className="h-9 px-3 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50">
              <Check size={14} /> Approve all {approvable || ''}
            </button>
          )}
        </div>
      </div>

      {error && <p className="shrink-0 rounded-xl bg-destructive/10 border border-destructive/20 px-3 py-2 text-sm font-semibold text-destructive">{error}</p>}
      {note && <p className="shrink-0 rounded-xl bg-primary/10 border border-primary/20 px-3 py-2 text-sm font-semibold text-primary">{note}</p>}
      {!data && !error && <p className="text-sm text-muted-foreground">Loading…</p>}

      {data && c && (c.total === 0 || list.length === 0) && (
        <div className="rounded-3xl bg-white border border-border p-8 text-center">
          <p className="font-black">{c.total === 0 ? 'No photos yet' : filter === 'waiting' ? 'All reviewed' : 'No photos here'}</p>
          {c.total === 0 && <p className="text-sm text-muted-foreground mt-1">Add photos on the <Link href="/data" className="font-bold text-primary">Photos page</Link>.</p>}
        </div>
      )}

      {data && photo && list.length > 0 && (
        <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_17rem_4.5rem]">
          <div ref={stageRef} className="min-h-[18rem] rounded-2xl bg-white border border-border p-2 flex items-center justify-center overflow-hidden">
            <BoxEditor key={photo.stem} src={urlFor(photo.stem)} items={items} sel={sel} defaultCls={cls} maxHeight={Math.max(200, stageHeight - 16)} onChange={edit} />
          </div>

          <div className="rounded-2xl bg-white border border-border p-3 flex flex-col gap-3 overflow-y-auto min-h-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className={cn('rounded-md px-2 py-0.5 font-bold', STATUS_STYLE[photo.status])}>{STATUS_TEXT[photo.status]}</span>
              {photo.by && photo.items.length > 0 && <span className="text-muted-foreground">by {BY[photo.by]}</span>}
              <span className="ml-auto text-muted-foreground tabular-nums">{index + 1} / {list.length}</span>
            </div>

            {(photo.edits?.length || photo.removed?.length) ? (
              <div className="rounded-xl bg-amber-500/10 px-2.5 py-2 text-xs space-y-1">
                {photo.edits?.map((e) => (
                  <p key={e.id}>{e.type === 'remove' ? `User removed a ${CLASS_NAMES[e.from ?? ''] ?? 'detected'} item.` : `User changed ${CLASS_NAMES[e.from ?? ''] ?? 'a label'} to ${CLASS_NAMES[e.to ?? ''] ?? 'another label'}.`}</p>
                ))}
                {photo.removed?.map((r, i) => (
                  <p key={i} className="flex items-center gap-2">
                    Removed: {CLASS_NAMES[r.cls]}
                    <button type="button" disabled={busy !== null} onClick={() => void call('item', '/api/lab/pool', 'PUT', { stem: photo.stem, putBack: i })}
                      className="h-6 px-2 rounded-md bg-white border border-border text-[11px] font-bold hover:border-primary/40 disabled:opacity-50">Put back</button>
                  </p>
                ))}
              </div>
            ) : null}

            <div>
              <div className="grid grid-cols-2 gap-1.5">
                {data.classes.map((k, i) => {
                  const active = (sel !== null ? items[sel]?.cls : cls) === k;
                  return (
                    <button key={k} type="button" onClick={() => pickClass(k as PhotoItem['cls'])}
                      className={cn('h-9 px-2 rounded-lg border text-xs font-bold transition-colors flex items-center gap-1.5 text-left', active ? 'text-white border-transparent' : 'border-border bg-white hover:border-primary/40')}
                      style={active ? { background: CLASS_COLORS[k as PhotoItem['cls']] } : undefined}>
                      <span className="opacity-60">{i + 1}</span><span className="truncate">{CLASS_NAMES[k] ?? k}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span>{items.length ? `${items.length} box${items.length === 1 ? '' : 'es'}` : 'Drag on the photo to draw a box'}</span>
                {sel !== null && (
                  <button type="button" onClick={deleteBox} className="font-bold text-muted-foreground hover:text-destructive inline-flex items-center gap-1"><Trash2 size={11} /> Delete box</button>
                )}
              </div>
            </div>

            {askOk && (
              <div className="rounded-xl bg-secondary/50 px-2.5 py-2 flex flex-wrap items-center gap-2 text-xs">
                <SnapBotMark size={18} />
                {photo.ai ? (
                  <>
                    <span className="flex-1 min-w-0">{photo.ai.cls ? <><span className="font-bold">{CLASS_NAMES[photo.ai.cls]}</span> {Math.round(photo.ai.confidence * 100)}%</> : 'Not sure'}{photo.ai.reason && <span className="block text-muted-foreground">{photo.ai.reason}</span>}</span>
                    {photo.ai.cls && aiDiffers && <button type="button" onClick={useAi} className="h-7 px-2 rounded-md bg-white border border-border font-bold hover:border-primary/40">Use</button>}
                  </>
                ) : (
                  <>
                    <span className="flex-1 text-muted-foreground">SnapBot has not looked yet</span>
                    <button type="button" onClick={() => void askAi([photo.stem])} disabled={busy !== null} className="h-7 px-2 rounded-md bg-white border border-border font-bold hover:border-primary/40 disabled:opacity-50">Ask SnapBot</button>
                  </>
                )}
              </div>
            )}

            {(shots > 1 || (prev && askOk)) && (
              <div className="space-y-1.5 text-xs text-muted-foreground">
                {shots > 1 && (
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={whole} onChange={(e) => setWhole(e.target.checked)} className="h-3.5 w-3.5 accent-[#19806d]" />
                    Same class for all {shots} shots
                  </label>
                )}
                {prev && askOk && prev.source === 'own' && (
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={sameAsPrevious} disabled={busy !== null} onChange={(e) => void setSameItem(e.target.checked)} className="h-3.5 w-3.5 accent-[#19806d]" />
                    Same item as the one before
                  </label>
                )}
              </div>
            )}

            <div className="mt-auto space-y-2 pt-1">
              {photo.status !== 'approved' && (
                <button type="button" onClick={() => void approve()} disabled={busy !== null || items.length === 0}
                  className="w-full h-10 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50">
                  <Check size={15} /> Approve and next
                </button>
              )}
              {photo.status === 'approved' && <p className="text-xs font-bold text-primary">In the training pool. Saving a change sends it back to Waiting.</p>}
              {photo.status === 'approved' && dirty && (
                <button type="button" onClick={() => void saveChanges()} disabled={busy !== null}
                  className="w-full h-10 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50">
                  <Check size={15} /> Save changes
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                {photo.status === 'rejected'
                  ? <button type="button" onClick={() => void restore()} disabled={busy !== null} className="h-9 rounded-lg border border-border bg-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"><RotateCcw size={13} /> Put back</button>
                  : <button type="button" onClick={() => void reject()} disabled={busy !== null} className="h-9 rounded-lg border border-border bg-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"><X size={13} /> Reject</button>}
                {confirming === 'remove' ? (
                  <span className="flex items-center justify-center gap-1 h-9 rounded-lg border border-destructive/40 text-xs font-bold">
                    <button type="button" onClick={() => void remove()} disabled={busy !== null} className="px-2 text-destructive disabled:opacity-50">Remove</button>
                    <button type="button" onClick={() => setConfirming(null)} className="px-2 text-muted-foreground">Keep</button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setConfirming('remove')} disabled={busy !== null} className="h-9 rounded-lg border border-border bg-white text-xs font-bold text-muted-foreground hover:text-destructive flex items-center justify-center gap-1.5 disabled:opacity-50"><Trash2 size={13} /> Remove</button>
                )}
              </div>
            </div>
          </div>

          <ul className="hidden lg:flex flex-col gap-1.5 overflow-y-auto min-h-0 pr-0.5">
            {list.map((p) => (
              <li key={p.stem} className="shrink-0">
                <button type="button" onClick={() => setStem(p.stem)} aria-label={`Photo ${p.stem}`}
                  className={cn('relative block w-full aspect-square rounded-lg overflow-hidden border-2', p.stem === stem ? 'border-primary' : 'border-transparent hover:border-primary/40')}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={urlFor(p.stem)} alt="" loading="lazy" className="h-full w-full object-cover" />
                  <span className={cn('absolute top-1 right-1 h-2.5 w-2.5 rounded-full ring-2 ring-white', STATUS_STYLE[p.status].split(' ')[0])} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
