'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, ImagePlus, Loader2, SkipForward, Trash2 } from 'lucide-react';
import type { OwnPhoto } from '@/lib/lab/own-photos';
import { cn } from '@/lib/utils';

type Box = [number, number, number, number];
interface OwnData { classes: string[]; photos: OwnPhoto[]; groups: number; labelled: number }

const NAMES: Record<string, string> = { plastic: 'Plastic', glass: 'Glass', metal: 'Metal', paper: 'Paper & cardboard', food_waste: 'Food waste', general_waste: 'General waste' };
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const urlFor = (stem: string) => `/api/lab/image?dataset=own-malaysia&ref=${encodeURIComponent(`images/${stem}.jpg`)}`;
const isDone = (p: OwnPhoto) => !!(p.cls && p.box) || !!p.skipped;

/** Draws and adjusts one box over a photo: drag on empty space to draw, drag the box to move it, drag a corner to resize. */
function BoxEditor({ src, box, onChange }: { src: string; box: Box | null; onChange: (b: Box | null) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: 'draw' | 'move' | 'corner'; start: [number, number]; origin: Box | null; corner?: number } | null>(null);

  const point = (e: React.PointerEvent): [number, number] => {
    const r = wrap.current!.getBoundingClientRect();
    return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)];
  };
  const norm = (a: [number, number], b: [number, number]): Box => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];

  function down(e: React.PointerEvent, mode: 'draw' | 'move' | 'corner', corner?: number) {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    wrap.current?.setPointerCapture?.(e.pointerId);
    drag.current = { mode, start: point(e), origin: box, corner };
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const p = point(e);
    if (d.mode === 'draw') onChange(norm(d.start, p));
    else if (d.mode === 'move' && d.origin) {
      const [dx, dy] = [p[0] - d.start[0], p[1] - d.start[1]];
      const w = d.origin[2] - d.origin[0], h = d.origin[3] - d.origin[1];
      const x1 = Math.min(1 - w, Math.max(0, d.origin[0] + dx)), y1 = Math.min(1 - h, Math.max(0, d.origin[1] + dy));
      onChange([x1, y1, x1 + w, y1 + h]);
    } else if (d.mode === 'corner' && d.origin) {
      const o = d.origin;
      // The corner opposite to the one being dragged stays where it is.
      const fixed: [number, number] = [d.corner === 0 || d.corner === 2 ? o[2] : o[0], d.corner === 0 || d.corner === 1 ? o[3] : o[1]];
      onChange(norm(fixed, p));
    }
  }
  function up() { drag.current = null; }

  const corners: [number, number][] = box ? [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]] : [];
  return (
    <div ref={wrap} className="relative inline-block select-none touch-none max-w-full" onPointerDown={(e) => down(e, 'draw')} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="Your photo" draggable={false} className="block max-h-[68vh] max-w-full rounded-2xl" />
      {box && (
        <>
          <div className="absolute border-2 border-primary bg-primary/10 cursor-move" style={{ left: `${box[0] * 100}%`, top: `${box[1] * 100}%`, width: `${(box[2] - box[0]) * 100}%`, height: `${(box[3] - box[1]) * 100}%` }}
            onPointerDown={(e) => down(e, 'move')} />
          {corners.map(([x, y], i) => (
            <div key={i} className="absolute h-3.5 w-3.5 -ml-[7px] -mt-[7px] rounded-full bg-white border-2 border-primary cursor-nwse-resize"
              style={{ left: `${x * 100}%`, top: `${y * 100}%` }} onPointerDown={(e) => down(e, 'corner', i)} />
          ))}
        </>
      )}
    </div>
  );
}

export default function OwnPhotosPage() {
  const [data, setData] = useState<OwnData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stem, setStem] = useState<string | null>(null);
  const [cls, setCls] = useState<string | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [whole, setWhole] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [folder, setFolder] = useState('');
  const [importing, setImporting] = useState(false);
  const files = useRef<HTMLInputElement>(null);

  const apply = useCallback((body: OwnData, keep?: string | null) => {
    setData(body);
    setStem((s) => {
      const wanted = keep ?? s;
      if (wanted && body.photos.some((p) => p.stem === wanted)) return wanted;
      return (body.photos.find((p) => !isDone(p)) ?? body.photos[0])?.stem ?? null;
    });
  }, []);
  const load = useCallback(async () => {
    const r = await fetch('/api/lab/own');
    const body = await r.json();
    if (!r.ok) setError(body.error);
    else apply(body);
  }, [apply]);
  useEffect(() => { void load(); }, [load]);

  const photos = useMemo(() => data?.photos ?? [], [data]);
  const index = photos.findIndex((p) => p.stem === stem);
  const photo = index >= 0 ? photos[index] : null;
  // Opening another photo loads its saved class and box; a shot with no box yet starts with the previous shot of the same item.
  useEffect(() => {
    if (!photo) { setCls(null); setBox(null); return; }
    const prev = photos.filter((p) => p.group === photo.group && p.stem !== photo.stem && p.box).slice(-1)[0];
    setCls(photo.cls ?? prev?.cls ?? null);
    setBox(photo.box ?? null);
  }, [photo?.stem]); // eslint-disable-line react-hooks/exhaustive-deps

  async function send(method: string, body: unknown, keep?: string | null) {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch('/api/lab/own', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error);
      apply(out, keep);
      return out as OwnData;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return null;
    } finally {
      setBusy(false);
    }
  }

  function nextUndone(from: OwnPhoto[], after: number) {
    return [...from.slice(after + 1), ...from.slice(0, after)].find((p) => !isDone(p))?.stem ?? from[Math.min(after + 1, from.length - 1)]?.stem ?? null;
  }
  async function save() {
    if (!photo || !cls || !box) return;
    const out = await send('PUT', { stem: photo.stem, cls, box, skipped: false, wholeGroup: whole }, photo.stem);
    if (out) setStem(nextUndone(out.photos, out.photos.findIndex((p) => p.stem === photo.stem)));
  }
  async function skip() {
    if (!photo) return;
    const out = await send('PUT', { stem: photo.stem, skipped: true }, photo.stem);
    if (out) setStem(nextUndone(out.photos, out.photos.findIndex((p) => p.stem === photo.stem)));
  }
  async function suggestAgain() {
    if (!confirm('Group all photos into items again from their colours? Your own corrections to the items are replaced (classes and boxes stay).')) return;
    await send('POST', { suggestItems: true });
  }
  async function setSameItem(same: boolean) {
    if (!photo) return;
    await send('PUT', { stem: photo.stem, newItem: !same }, photo.stem);
  }
  async function remove() {
    if (!photo || !confirm('Remove this photo from your dataset?')) return;
    await send('DELETE', { stem: photo.stem });
  }

  async function importFolder() {
    if (!folder.trim()) return;
    setImporting(true);
    setError(null);
    try {
      const r = await fetch('/api/lab/own', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ folder }) });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error);
      apply(out);
      if (out.failed.length) setError(`${out.failed.length} files could not be read as photos and were skipped.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setImporting(false);
    }
  }

  async function upload(list: FileList | null) {
    if (!list?.length) return;
    const all = [...list].filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic)$/i.test(f.name));
    setError(null);
    setProgress({ done: 0, total: all.length });
    let failed = 0;
    // Six photos at a time: big camera photos are 4 MB each, and one request should stay small.
    for (let i = 0; i < all.length; i += 6) {
      const form = new FormData();
      for (const f of all.slice(i, i + 6)) { form.append('file', f); form.append('takenAt', String(f.lastModified)); }
      try {
        const r = await fetch('/api/lab/own', { method: 'POST', body: form });
        const out = await r.json();
        if (!r.ok) throw new Error(out.error);
        failed += out.failed.length;
        apply(out);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        break;
      }
      setProgress({ done: Math.min(all.length, i + 6), total: all.length });
    }
    if (failed) setError(`${failed} files could not be read as photos and were skipped.`);
    setProgress(null);
    if (files.current) files.current.value = '';
  }

  // Keys: 1-6 pick the class, Enter saves, arrows move between photos.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!data || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      const n = Number(e.key);
      if (n >= 1 && n <= data.classes.length) setCls(data.classes[n - 1]);
      else if (e.key === 'Enter') void save();
      else if (e.key === 'ArrowRight') setStem(photos[Math.min(photos.length - 1, index + 1)]?.stem ?? null);
      else if (e.key === 'ArrowLeft') setStem(photos[Math.max(0, index - 1)]?.stem ?? null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const prevPhoto = index > 0 ? photos[index - 1] : undefined;
  const sameAsPrevious = !!photo && !!prevPhoto && prevPhoto.group === photo.group;
  const total = photos.length;
  const left = photos.filter((p) => !isDone(p)).length;
  const prevInGroup = photo ? photos.filter((p) => p.group === photo.group && p.stem !== photo.stem && p.box).slice(-1)[0] : undefined;

  return (
    <div className="animate-appear space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link href="/data" className="inline-flex items-center gap-0.5 text-xs font-bold text-muted-foreground hover:text-foreground"><ArrowLeft size={13} /> Data</Link>
          <h1 className="text-2xl font-black tracking-tight">My photos</h1>
        </div>
        <div className="flex items-center gap-3">
          {total > 0 && <p className="text-sm text-muted-foreground"><span className="font-bold text-foreground">{total - left}</span> of {total} done · {data?.groups ?? 0} items</p>}
          {total > 0 && <button type="button" onClick={() => void suggestAgain()} disabled={busy} className="h-10 px-3 rounded-xl border border-border bg-white text-xs font-bold disabled:opacity-50">Suggest items again</button>}
          <input ref={files} type="file" accept="image/*" multiple className="hidden" onChange={(e) => void upload(e.target.files)} />
          <button type="button" onClick={() => files.current?.click()} disabled={!!progress}
            className="h-10 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50">
            {progress ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
            {progress ? `Adding ${progress.done} of ${progress.total}…` : 'Add photos'}
          </button>
        </div>
      </div>

      {error && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {!data && !error && <p className="text-sm text-muted-foreground">Loading…</p>}

      <div className="rounded-3xl bg-white border border-border p-4 flex flex-wrap items-center gap-3">
        <p className="text-sm font-bold">Add a folder</p>
        <input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="C:\Users\you\Pictures\my-photos" aria-label="Folder on this computer"
          className="h-10 flex-1 min-w-[16rem] rounded-xl border border-border bg-white px-3 text-sm" />
        <button type="button" onClick={() => void importFolder()} disabled={importing || !folder.trim()}
          className="h-10 px-4 rounded-xl border border-border bg-white text-sm font-bold flex items-center gap-2 disabled:opacity-50">
          {importing ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />} {importing ? 'Adding…' : 'Add every photo in it'}
        </button>
        <p className="text-xs text-muted-foreground w-full">The folder must be on this computer. The time in each file name (IMG_20261122_135541) is used to put them in order.</p>
      </div>

      {data && total === 0 && !progress && (
        <div className="rounded-3xl bg-white border border-dashed border-border p-10 text-center">
          <p className="font-black">No photos yet</p>
          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
            Choose the photos you took (for example the ones in your phone&apos;s camera folder, copied to this computer). Shots of the same item are found from the colours and the time they were taken, so you pick its class once. Check the boundaries as you go.
          </p>
        </div>
      )}

      {data && total > 0 && photo && (
        <div className="grid gap-5 lg:grid-cols-[1fr_16rem]">
          <div className="rounded-3xl bg-white border border-border p-4 space-y-4">
            <div className="flex justify-center"><BoxEditor key={photo.stem} src={urlFor(photo.stem)} box={box} onChange={setBox} /></div>
            <p className="text-xs text-muted-foreground text-center">
              Drag on the photo to draw a box around the item. Drag the box to move it and a corner to resize it.
              {prevInGroup && !photo.box && ' The box of the previous shot of this item is a good start:'}
              {prevInGroup && !photo.box && <button type="button" onClick={() => setBox(prevInGroup.box)} className="ml-1 inline-flex items-center gap-1 font-bold text-primary"><Copy size={11} /> copy it</button>}
            </p>

            <div>
              <p className="text-sm font-bold mb-2">What is it?</p>
              <div className="flex flex-wrap gap-2">
                {data.classes.map((c, i) => (
                  <button key={c} type="button" onClick={() => setCls(c)}
                    className={cn('h-10 px-4 rounded-xl border text-sm font-bold transition-colors', cls === c ? 'border-primary bg-primary text-white' : 'border-border bg-white hover:border-primary/40')}>
                    <span className="opacity-60 mr-1.5">{i + 1}</span>{NAMES[c] ?? c}
                  </button>
                ))}
              </div>
              <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={whole} onChange={(e) => setWhole(e.target.checked)} className="h-4 w-4 accent-[#19806d]" />
                Use this class for every shot of this item ({photos.filter((p) => p.group === photo.group).length} shots)
              </label>
              {prevPhoto && (
                <label className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                  <input type="checkbox" checked={sameAsPrevious} disabled={busy} onChange={(e) => void setSameItem(e.target.checked)} className="h-4 w-4 accent-[#19806d]" />
                  Same item as the photo before this one (suggested from the colours; fix it if it is wrong)
                </label>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <button type="button" onClick={() => void save()} disabled={busy || !cls || !box}
                className="h-11 px-5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50">
                <Check size={15} /> Save and next
              </button>
              <button type="button" onClick={() => void skip()} disabled={busy}
                className="h-11 px-4 rounded-xl border border-border bg-white text-sm font-bold flex items-center gap-2 disabled:opacity-50"><SkipForward size={15} /> Leave this photo out</button>
              <button type="button" onClick={() => void remove()} disabled={busy}
                className="h-11 px-4 rounded-xl border border-border bg-white text-sm font-bold text-muted-foreground hover:text-destructive flex items-center gap-2 disabled:opacity-50 ml-auto"><Trash2 size={15} /> Remove</button>
            </div>
            <p className="text-[11px] text-muted-foreground">Keys: 1 to 6 pick the class, Enter saves, the arrow keys move between photos.</p>
          </div>

          <div className="rounded-3xl bg-white border border-border p-3 max-h-[78vh] overflow-y-auto">
            <ul className="grid grid-cols-3 lg:grid-cols-2 gap-2">
              {photos.map((p, i) => (
                <li key={p.stem} className={cn(i > 0 && photos[i - 1].group !== p.group && 'ring-0')}>
                  <button type="button" onClick={() => setStem(p.stem)} aria-label={`Photo ${p.stem}`}
                    className={cn('relative block w-full aspect-square rounded-xl overflow-hidden border-2', p.stem === stem ? 'border-primary' : i > 0 && photos[i - 1].group === p.group ? 'border-secondary hover:border-primary/40' : 'border-foreground/25 hover:border-primary/40')}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={urlFor(p.stem)} alt="" loading="lazy" className="h-full w-full object-cover" />
                    <span className={cn('absolute bottom-1 left-1 right-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold truncate',
                      p.skipped ? 'bg-black/60 text-white' : p.cls && p.box ? 'bg-primary text-white' : 'bg-amber-500 text-white')}>
                      {p.skipped ? 'Left out' : p.cls && p.box ? NAMES[p.cls] ?? p.cls : p.cls ? 'Needs a box' : 'To label'}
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
