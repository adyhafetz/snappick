'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bot, Check, Loader2, RotateCcw, Sparkles, Trash2, X } from 'lucide-react';
import { BoxEditor } from '@/components/lab/BoxEditor';
import { ReviewTabs } from '@/components/lab/ReviewTabs';
import { CLASS_NAMES } from '@/lib/lab/classes';
import type { Box, LabelledBy, OwnPhoto, PhotoStatus } from '@/lib/lab/own-photos';
import type { PoolCounts } from '@/lib/lab/server/pool';
import { cn } from '@/lib/utils';

interface PoolData { classes: string[]; photos: OwnPhoto[]; counts: PoolCounts }
type StatusFilter = 'waiting' | PhotoStatus;
type SourceFilter = 'all' | 'own' | 'app';

const urlFor = (stem: string) => `/api/lab/image?dataset=snappick-photos&ref=${encodeURIComponent(`images/${stem}.jpg`)}`;
const BY: Record<LabelledBy, string> = { me: 'you', ai: 'AI', claude: 'Claude', app: 'the app' };
const STATUS_TEXT: Record<PhotoStatus, string> = { new: 'To label', labelled: 'Labelled', approved: 'Approved', rejected: 'Rejected' };
const STATUS_STYLE: Record<PhotoStatus, string> = {
  new: 'bg-amber-500 text-white', labelled: 'bg-sky-600 text-white', approved: 'bg-primary text-white', rejected: 'bg-black/60 text-white',
};
const same = (a: Box | null, b: Box | null) => (a === null || b === null ? a === b : a.every((v, i) => Math.abs(v - b[i]) < 1e-6));

export default function InboxPage() {
  const [data, setData] = useState<PoolData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>('waiting');
  const [source, setSource] = useState<SourceFilter>('all');
  const [stem, setStem] = useState<string | null>(null);
  const [cls, setCls] = useState<string | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [whole, setWhole] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const apply = useCallback((body: Partial<PoolData> & Pick<PoolData, 'photos' | 'counts'>) => setData((prev) => ({ classes: body.classes ?? prev?.classes ?? [], photos: body.photos, counts: body.counts })), []);
  const load = useCallback(async () => {
    const r = await fetch('/api/lab/pool');
    const body = await r.json();
    if (!r.ok) setError(body.error);
    else apply(body);
  }, [apply]);
  useEffect(() => { void load(); }, [load]);

  const photos = useMemo(() => data?.photos ?? [], [data]);
  const list = useMemo(() => photos.filter((p) => (source === 'all' || p.source === source) && (filter === 'waiting' ? p.status === 'new' || p.status === 'labelled' : p.status === filter)), [photos, source, filter]);
  const photo = photos.find((p) => p.stem === stem) ?? null;
  const index = list.findIndex((p) => p.stem === stem);

  // Keep a photo of the list open: the first one when nothing (or something no longer in the list) is open.
  useEffect(() => {
    if (!list.length) { if (stem !== null && !photo) setStem(null); return; }
    if (!stem || (!list.some((p) => p.stem === stem) && !photo)) setStem(list[0].stem);
  }, [list, stem, photo]);

  // Opening another photo loads its saved class and box; a shot with no label yet starts with the class of the previous shot of the item.
  useEffect(() => {
    if (!photo) { setCls(null); setBox(null); return; }
    const prev = photos.filter((p) => p.group === photo.group && p.stem !== photo.stem && p.items.length).slice(-1)[0];
    setCls(photo.items[0]?.cls ?? prev?.items[0]?.cls ?? null);
    setBox(photo.items[0]?.box ?? null);
  }, [photo?.stem]); // eslint-disable-line react-hooks/exhaustive-deps

  const isOwn = photo?.source === 'own';
  const dirty = !!photo && isOwn && (cls !== (photo.items[0]?.cls ?? null) || !same(box, photo.items[0]?.box ?? null));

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
    if (!photo) return;
    const go = nextStem();
    const change: Record<string, unknown> = { stem: photo.stem, status: 'approved' };
    if (dirty) { change.cls = cls; change.box = box; change.wholeGroup = whole && cls !== (photo.items[0]?.cls ?? null); }
    if (await call('approve', '/api/lab/pool', 'PUT', change)) setStem(go);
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
    if (!photo || !confirm('Remove this photo for good?')) return;
    const go = nextStem();
    if (await call('remove', '/api/lab/pool', 'DELETE', { stem: photo.stem })) setStem(go);
  }
  async function setSameItem(sameItem: boolean) {
    if (photo) await call('item', '/api/lab/pool', 'PUT', { stem: photo.stem, newItem: !sameItem });
  }
  async function fixItem(i: number, to: string) {
    if (!photo) return;
    await call('item', '/api/lab/pool', 'PUT', { stem: photo.stem, items: photo.items.map((it, k) => (k === i ? { ...it, cls: to } : it)) });
  }
  async function dropItem(i: number) {
    if (!photo) return;
    await call('item', '/api/lab/pool', 'PUT', { stem: photo.stem, items: photo.items.filter((_, k) => k !== i) });
  }
  async function useAi() {
    if (!photo?.ai?.cls) return;
    setCls(photo.ai.cls);
    if (photo.ai.box) setBox(photo.ai.box);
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
      if (out.asked) setNote(`AI looked at ${out.asked} photo${out.asked === 1 ? '' : 's'}. Check what it suggested before you approve.`);
      if (failed.length) setError(`${failed.length} could not be labelled: ${failed[0].error}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function approveAll() {
    const waiting = photos.filter((p) => p.status === 'labelled' && p.items.length);
    if (!waiting.length) return;
    const by = (Object.keys(BY) as LabelledBy[]).map((k) => [k, waiting.filter((p) => p.by === k).length] as const).filter(([, n]) => n);
    const text = by.map(([k, n]) => `${n} labelled by ${BY[k]}`).join(', ');
    if (!confirm(`Approve ${waiting.length} labelled photos (${text}) so training can use them? Photos that are still unlabelled stay here.`)) return;
    const out = await call('approve-all', '/api/lab/pool', 'PUT', { approveWaiting: {} });
    if (out) setNote(`${(out as unknown as { approved: number }).approved} photos approved. They are in the training pool now.`);
  }

  // Keys: 1-6 pick the class, Enter approves, arrows move between photos.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (!data || !isOwn || tag === 'INPUT' || tag === 'SELECT') return;
      const n = Number(e.key);
      if (n >= 1 && n <= data.classes.length) setCls(data.classes[n - 1]);
      else if (e.key === 'Enter' && photo && photo.status !== 'approved' && (photo.items.length || (cls && box))) void approve();
      else if (e.key === 'ArrowRight') setStem(list[Math.min(list.length - 1, index + 1)]?.stem ?? null);
      else if (e.key === 'ArrowLeft') setStem(list[Math.max(0, index - 1)]?.stem ?? null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const c = data?.counts;
  const waiting = c ? c.byStatus.new + c.byStatus.labelled : 0;
  const approvable = photos.filter((p) => p.status === 'labelled' && p.items.length).length;
  const askable = photos.filter((p) => p.source === 'own' && p.status !== 'rejected' && !p.ai).length;
  const prev = index > 0 ? list[index - 1] : undefined;
  const sameAsPrevious = !!photo && !!prev && prev.group === photo.group && prev.source === photo.source;
  const canApprove = !!photo && photo.status !== 'approved' && (isOwn ? !!(cls && box) || photo.items.length > 0 : photo.items.length > 0);
  const aiDiffers = !!photo?.ai?.cls && photo.ai.cls !== cls;

  const FILTERS: { id: StatusFilter; label: string; n: number }[] = c ? [
    { id: 'waiting', label: 'Waiting for you', n: waiting },
    { id: 'approved', label: 'Approved', n: c.byStatus.approved },
    { id: 'rejected', label: 'Rejected', n: c.byStatus.rejected },
  ] : [];

  return (
    <div className="animate-appear space-y-5">
      <ReviewTabs />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight">New photos</h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-3xl">Photos you add and photos people share from the app wait here. Check the material and box, then approve. Only approved photos are used for training.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void askAi('all')} disabled={busy !== null || askable === 0}
            title="Asks an AI model to suggest a material and a box for the photos you added. Photos from the app are never sent."
            className="h-10 px-4 rounded-xl border border-border bg-white text-sm font-bold flex items-center gap-2 hover:border-primary/40 disabled:opacity-50">
            {busy === 'ai' ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} className="text-primary" />} Ask AI to label {askable || ''}
          </button>
          <button type="button" onClick={() => void approveAll()} disabled={busy !== null || approvable === 0}
            className="h-10 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50">
            <Check size={15} /> Approve all labelled {approvable || ''}
          </button>
        </div>
      </div>

      {error && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {note && <p className="rounded-2xl bg-primary/10 border border-primary/20 p-3 text-sm font-semibold text-primary">{note}</p>}
      {!data && !error && <p className="text-sm text-muted-foreground">Loading…</p>}

      {data && c && (
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" onClick={() => setFilter(f.id)}
              className={cn('h-9 px-3 rounded-xl border text-sm font-bold', filter === f.id ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-white text-muted-foreground hover:text-foreground')}>
              {f.label} <span className="tabular-nums opacity-70">{f.n}</span>
            </button>
          ))}
          <span className="mx-1 h-6 w-px bg-border" />
          {([['all', 'All sources'], ['own', `Added by us ${c.bySource.own}`], ['app', `From app users ${c.bySource.app}`]] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setSource(id)}
              className={cn('h-9 px-3 rounded-xl border text-sm font-bold', source === id ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-white text-muted-foreground hover:text-foreground')}>
              {label}
            </button>
          ))}
        </div>
      )}

      {data && c && c.total === 0 && (
        <div className="rounded-3xl bg-white border border-dashed border-border p-10 text-center">
          <p className="font-black">Nothing here yet</p>
          <p className="text-sm text-muted-foreground mt-1">Add photos on the <Link href="/data" className="font-bold text-primary">Data page</Link>: upload your own, or check for photos shared from the app.</p>
        </div>
      )}
      {data && c && c.total > 0 && list.length === 0 && (
        <div className="rounded-3xl bg-white border border-border p-8 text-center">
          <p className="font-black">{filter === 'waiting' ? 'Everything is reviewed' : 'No photos here'}</p>
          <p className="text-sm text-muted-foreground mt-1">{filter === 'waiting' ? `${c.byStatus.approved} approved photos are in the training pool.` : 'Try another filter.'}</p>
        </div>
      )}

      {data && photo && list.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-[1fr_15rem]">
          <div className="rounded-3xl bg-white border border-border p-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={cn('rounded-md px-2 py-0.5 font-bold', STATUS_STYLE[photo.status])}>{STATUS_TEXT[photo.status]}</span>
              <span className="rounded-md px-2 py-0.5 font-bold bg-secondary">{isOwn ? 'Added by us' : 'From an app user'}</span>
              {photo.by && photo.items.length > 0 && <span className="text-muted-foreground">labelled by {BY[photo.by]}</span>}
              <span className="ml-auto text-muted-foreground">{index + 1} of {list.length}</span>
            </div>

            <div className="flex justify-center">
              {isOwn
                ? <BoxEditor key={photo.stem} src={urlFor(photo.stem)} box={box} onChange={setBox} />
                : <BoxEditor key={photo.stem} src={urlFor(photo.stem)} others={photo.items} />}
            </div>
            <p className="text-xs text-muted-foreground text-center">
              {isOwn ? 'Drag on the photo to draw a box around the item. Drag the box to move it and a corner to resize it.' : 'The boxes are what the app found, with any label edit you already checked.'}
            </p>

            {isOwn ? (
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-bold mb-2">What is it?</p>
                  <div className="flex flex-wrap gap-2">
                    {data.classes.map((k, i) => (
                      <button key={k} type="button" onClick={() => setCls(k)}
                        className={cn('h-10 px-4 rounded-xl border text-sm font-bold transition-colors', cls === k ? 'border-primary bg-primary text-white' : 'border-border bg-white hover:border-primary/40')}>
                        <span className="opacity-60 mr-1.5">{i + 1}</span>{CLASS_NAMES[k] ?? k}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-secondary/50 p-3 flex flex-wrap items-center gap-3 text-sm">
                  <Bot size={16} className="text-primary shrink-0" />
                  {photo.ai ? (
                    <>
                      <span>AI says <span className="font-bold">{photo.ai.cls ? CLASS_NAMES[photo.ai.cls] : 'no waste item or not sure'}</span>{photo.ai.cls ? ` (${Math.round(photo.ai.confidence * 100)}%)` : ''}{photo.ai.cls && !photo.ai.box ? ', no box' : ''}.</span>
                      {aiDiffers && <button type="button" onClick={() => void useAi()} className="h-8 px-3 rounded-lg bg-white border border-border text-xs font-bold hover:border-primary/40">Use it</button>}
                    </>
                  ) : (
                    <>
                      <span className="text-muted-foreground">No AI suggestion yet.</span>
                      <button type="button" onClick={() => void askAi([photo.stem])} disabled={busy !== null}
                        className="h-8 px-3 rounded-lg bg-white border border-border text-xs font-bold hover:border-primary/40 disabled:opacity-50">Ask AI</button>
                    </>
                  )}
                </div>

                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input type="checkbox" checked={whole} onChange={(e) => setWhole(e.target.checked)} className="h-4 w-4 accent-[#19806d]" />
                  When I change the class, use it for the other shots of this item too ({photos.filter((p) => p.source === 'own' && p.group === photo.group).length} shots)
                </label>
                {prev && prev.source === 'own' && (
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <input type="checkbox" checked={sameAsPrevious} disabled={busy !== null} onChange={(e) => void setSameItem(e.target.checked)} className="h-4 w-4 accent-[#19806d]" />
                    Same item as the photo before this one (suggested from the colours; fix it if it is wrong)
                  </label>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm font-bold">Items found ({photo.items.length})</p>
                {photo.items.map((it, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <select value={it.cls} onChange={(e) => void fixItem(i, e.target.value)} disabled={busy !== null} className="h-9 rounded-xl border border-border bg-white px-2 text-sm font-bold">
                      {data.classes.map((k) => <option key={k} value={k}>{CLASS_NAMES[k] ?? k}</option>)}
                    </select>
                    <button type="button" onClick={() => void dropItem(i)} disabled={busy !== null} className="h-9 px-3 rounded-xl border border-border bg-white text-xs font-bold text-muted-foreground hover:text-destructive">Not an item</button>
                  </div>
                ))}
                <p className="text-xs text-muted-foreground">This photo came from an app user, so it is never sent to an AI service.</p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
              {photo.status !== 'approved' && (
                <button type="button" onClick={() => void approve()} disabled={busy !== null || !canApprove}
                  className="h-11 px-5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50">
                  <Check size={15} /> Approve and next
                </button>
              )}
              {photo.status === 'rejected'
                ? <button type="button" onClick={() => void restore()} disabled={busy !== null} className="h-11 px-4 rounded-xl border border-border bg-white text-sm font-bold flex items-center gap-2 disabled:opacity-50"><RotateCcw size={15} /> Put back</button>
                : <button type="button" onClick={() => void reject()} disabled={busy !== null} className="h-11 px-4 rounded-xl border border-border bg-white text-sm font-bold flex items-center gap-2 disabled:opacity-50"><X size={15} /> Reject</button>}
              {photo.status === 'approved' && <span className="text-sm text-primary font-bold">In the training pool. Changing it sends it back here for approval.</span>}
              <button type="button" onClick={() => void remove()} disabled={busy !== null}
                className="h-11 px-4 rounded-xl border border-border bg-white text-sm font-bold text-muted-foreground hover:text-destructive flex items-center gap-2 disabled:opacity-50 ml-auto"><Trash2 size={15} /> Remove</button>
            </div>
            {isOwn && <p className="text-[11px] text-muted-foreground">Keys: 1 to 6 pick the material, Enter approves, the arrow keys move between photos.</p>}
          </div>

          <div className="rounded-3xl bg-white border border-border p-3 max-h-[78vh] overflow-y-auto">
            <ul className="grid grid-cols-3 lg:grid-cols-2 gap-2">
              {list.map((p) => (
                <li key={p.stem}>
                  <button type="button" onClick={() => setStem(p.stem)} aria-label={`Photo ${p.stem}`}
                    className={cn('relative block w-full aspect-square rounded-xl overflow-hidden border-2', p.stem === stem ? 'border-primary' : 'border-transparent hover:border-primary/40')}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={urlFor(p.stem)} alt="" loading="lazy" className="h-full w-full object-cover" />
                    <span className={cn('absolute bottom-1 left-1 right-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold truncate', STATUS_STYLE[p.status])}>
                      {p.status === 'labelled' && p.items[0] ? `${CLASS_NAMES[p.items[0].cls]}${p.items.length > 1 ? ` +${p.items.length - 1}` : ''}` : STATUS_TEXT[p.status]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
