'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Lock, Save, Shuffle, Trash2 } from 'lucide-react';
import { AUGMENTATIONS, BUILTIN_PIPELINES, DEFAULT_AUGMENT, DEFAULT_PIPELINE, isOn, MAX_REPEAT, type AugDef, type Augment, type Pipeline } from '@/lib/lab/pipeline';
import { GROUPS, stepsFor } from '@/lib/lab/preprocess';
import { cn } from '@/lib/utils';

interface DatasetInfo { id: string; name: string; prepare: 'as-is' | 'centre-crop' }
interface Sample { ref: string; boxes: number }
interface Draft { name: string; augment: Augment; repeat: Record<string, number> }

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const fromPipeline = (p: Pipeline): Draft => ({ name: p.builtin ? `${p.name} (copy)` : p.name, augment: { ...p.augment }, repeat: { ...p.repeat } });

/** Steps every photo goes through before training and on the phone: shown, not editable, because the phone must do the same. */
const PREPROCESS: { title: string; about: string }[] = [
  { title: 'Auto-orient', about: 'Photos are turned upright using their camera orientation tag. The phone does the same.' },
  { title: 'Centre square', about: 'Datasets marked centre-crop (Malaysian Trash) keep only the centre square, like the phone. Garbage Classification photos are used as they are.' },
  { title: 'Resize to 384 x 384', about: 'The size comes from the app’s model manifest (set the picture size on the Train page).' },
];
const NOT_OFFERED = ['Grayscale', 'Contrast / histogram equalisation', 'Blur / noise', 'Tiling'];

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={cn('h-6 w-11 rounded-full p-0.5 transition-colors shrink-0', on ? 'bg-primary' : 'bg-border')}>
      <span className={cn('block h-5 w-5 rounded-full bg-white shadow transition-transform', on && 'translate-x-5')} />
    </button>
  );
}

function AugCard({ def, augment, setAugment }: { def: AugDef; augment: Augment; setAugment: (a: Augment) => void }) {
  const on = isOn(def, augment);
  const memory = useRef<Augment>({});
  const toggle = (v: boolean) => {
    const next = { ...augment };
    for (const p of def.params) {
      if (!v) { memory.current[p.key] = augment[p.key]; next[p.key] = 0; }
      // Back on: the last value, else Ultralytics' default, else a gentle start (a quarter of the range, on the slider's step).
      else next[p.key] = memory.current[p.key] || p.default || Number((Math.max(p.step, Math.round(p.max / 4 / p.step) * p.step)).toFixed(4));
    }
    setAugment(next);
  };
  return (
    <div className={cn('rounded-2xl border p-3 space-y-2', on ? 'border-primary/40 bg-white' : 'border-border bg-secondary/30')}>
      <div className="flex items-center gap-3">
        <Switch on={on} onChange={toggle} label={def.title} />
        <p className="text-sm font-bold flex-1">{def.title}</p>
      </div>
      <p className="text-xs text-muted-foreground">{def.about}</p>
      {on && def.params.map((p) => (
        <label key={p.key} className="flex items-center gap-3 text-xs">
          <span className="w-32 shrink-0 text-muted-foreground">{p.label} <span className="font-mono">({p.key})</span></span>
          <input type="range" min={p.min} max={p.max} step={p.step} value={augment[p.key] ?? p.default} className="flex-1 accent-[#19806d]"
            onChange={(e) => setAugment({ ...augment, [p.key]: Number(e.target.value) })} />
          <span className="w-14 text-right font-mono">{augment[p.key] ?? p.default}</span>
        </label>
      ))}
    </div>
  );
}

export default function PreprocessPage() {
  const [datasets, setDatasets] = useState<DatasetInfo[] | null>(null);
  const [datasetId, setDatasetId] = useState<string | null>(null);
  const [seed, setSeed] = useState(1);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [ref, setRef] = useState<string | null>(null);
  const [pipelines, setPipelines] = useState<Pipeline[]>(BUILTIN_PIPELINES);
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_PIPELINE);
  const [draft, setDraft] = useState<Draft>(() => fromPipeline(BUILTIN_PIPELINES[0]));
  const [preview, setPreview] = useState<Augment>(DEFAULT_AUGMENT);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadPhotos = useCallback(async (dataset: string | null, s: number) => {
    const r = await fetch(`/api/lab/preprocess/samples?${dataset ? `dataset=${dataset}&` : ''}seed=${s}`);
    const body = await r.json();
    if (!r.ok) { setError(body.error); return; }
    setDatasets(body.datasets);
    if (!dataset) { setDatasetId(body.datasets[0]?.id ?? null); return; }
    setSamples(body.samples);
    setRef(body.samples[0]?.ref ?? null);
  }, []);
  const loadPipelines = useCallback(async () => {
    const r = await fetch('/api/lab/pipelines');
    const body = await r.json();
    if (!r.ok) { setError(body.error); return null; }
    setPipelines(body.pipelines);
    return body.pipelines as Pipeline[];
  }, []);

  useEffect(() => { void loadPhotos(null, 1); void loadPipelines(); }, [loadPhotos, loadPipelines]);
  useEffect(() => { if (datasetId) void loadPhotos(datasetId, seed); }, [datasetId, seed, loadPhotos]);

  // The preview follows the sliders, a moment after they stop moving.
  useEffect(() => {
    const t = setTimeout(() => setPreview(draft.augment), 500);
    return () => clearTimeout(t);
  }, [draft.augment]);

  const ds = datasets?.find((d) => d.id === datasetId) ?? null;
  const selected = pipelines.find((p) => p.id === selectedId) ?? null;
  const dirty = !!selected && !same({ augment: draft.augment, repeat: draft.repeat }, { augment: selected.augment, repeat: selected.repeat });
  const steps = useMemo(() => (ds ? stepsFor(ds.prepare, preview) : []), [ds, preview]);
  const augQuery = `&aug=${encodeURIComponent(JSON.stringify(preview))}`;

  function pick(id: string) {
    const p = pipelines.find((x) => x.id === id);
    if (!p) return;
    setSelectedId(id);
    setDraft(fromPipeline(p));
    setNote(null);
    setError(null);
  }

  async function save() {
    setBusy(true); setError(null); setNote(null);
    try {
      const r = await fetch('/api/lab/pipelines', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: draft.name, augment: draft.augment, repeat: draft.repeat }) });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      const list = await loadPipelines();
      const saved = (list ?? []).find((p) => p.id === body.pipeline.id);
      setSelectedId(body.pipeline.id);
      if (saved) setDraft({ name: saved.name, augment: { ...saved.augment }, repeat: { ...saved.repeat } });
      setNote(`Saved as “${body.pipeline.name}”. Pick it in step 4 (Train).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  }

  async function remove() {
    if (!selected || selected.builtin) return;
    setBusy(true); setError(null); setNote(null);
    try {
      const r = await fetch('/api/lab/pipelines', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: selected.id }) });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      await loadPipelines();
      pick(DEFAULT_PIPELINE);
      setNote('Deleted.');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  }

  const figureUrl = ref && datasetId
    ? `/api/lab/preprocess/figure?dataset=${encodeURIComponent(datasetId)}&ref=${encodeURIComponent(ref)}${augQuery}&name=${encodeURIComponent(draft.name)}`
    : null;

  return (
    <div className="animate-appear space-y-5">
      <div>
        <h1 className="text-2xl font-black tracking-tight">Preprocess</h1>
        <p className="text-sm text-muted-foreground mt-1">Build a pipeline: choose the augmentations and see them on a real photo. Save it, then pick it in <Link href="/train" className="font-bold text-primary">step 4 (Train)</Link>. Download the figure for your report.</p>
      </div>
      {error && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {note && <p className="rounded-2xl bg-primary/10 border border-primary/20 p-3 text-sm font-semibold text-primary">{note}</p>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] items-start">
        {/* Builder */}
        <div className="space-y-4 lg:sticky lg:top-20">
          <section className="rounded-3xl bg-white border border-border p-5 space-y-3">
            <h2 className="font-black">Pipeline</h2>
            <div className="flex flex-wrap gap-2">
              {pipelines.map((p) => (
                <button key={p.id} type="button" onClick={() => pick(p.id)}
                  className={cn('h-9 px-3 rounded-xl text-sm font-bold border', selectedId === p.id ? 'border-primary bg-secondary' : 'border-border bg-white text-muted-foreground hover:text-foreground')}>
                  {p.name}{p.builtin ? '' : ' •'}
                </button>
              ))}
            </div>
            <label className="block text-xs font-bold text-muted-foreground">Name
              <input value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="mt-1 w-full h-10 rounded-xl border border-border px-3 text-sm font-normal text-foreground" />
            </label>
            {selected?.builtin && <p className="text-xs text-muted-foreground">“{selected.name}” is built in and cannot be changed. Change the settings, give it a new name and save.</p>}
            {dirty && !selected?.builtin && <p className="text-xs text-amber-700">Unsaved changes.</p>}
            <div className="flex gap-2">
              <button type="button" disabled={busy || !draft.name.trim()} onClick={() => void save()}
                className="h-10 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50"><Save size={15} /> Save</button>
              {selected && !selected.builtin && (
                <button type="button" disabled={busy} onClick={() => void remove()}
                  className="h-10 px-4 rounded-xl border border-border bg-white text-sm font-bold text-muted-foreground hover:text-destructive flex items-center gap-2 disabled:opacity-50"><Trash2 size={15} /> Delete</button>
              )}
            </div>
          </section>

          <section className="rounded-3xl bg-white border border-border p-5 space-y-3">
            <h2 className="font-black">Preprocessing <span className="text-xs font-normal text-muted-foreground">every photo, and on the phone</span></h2>
            {PREPROCESS.map((s) => (
              <div key={s.title} className="flex gap-3 text-sm">
                <Lock size={14} className="mt-1 text-muted-foreground shrink-0" />
                <div><p className="font-bold">{s.title}</p><p className="text-xs text-muted-foreground">{s.about}</p></div>
              </div>
            ))}
            <p className="text-xs text-muted-foreground border-t border-border pt-3">
              Not offered: {NOT_OFFERED.join(', ')}. A step like these would have to run on the phone before every scan too, or the model would see different pictures in training and in the app. It would also slow scanning and need an app change.
            </p>
          </section>

          <section className="rounded-3xl bg-white border border-border p-5 space-y-3">
            <h2 className="font-black">Augmentation <span className="text-xs font-normal text-muted-foreground">training photos only</span></h2>
            <p className="text-xs text-muted-foreground">Applied at random with a different strength every epoch. A switch that is off sets the value to 0.</p>
            {AUGMENTATIONS.map((def) => <AugCard key={def.id} def={def} augment={draft.augment} setAugment={(augment) => setDraft({ ...draft, augment })} />)}
          </section>

          <section className="rounded-3xl bg-white border border-border p-5 space-y-3">
            <h2 className="font-black">Repeat photos <span className="text-xs font-normal text-muted-foreground">training photos only</span></h2>
            <p className="text-xs text-muted-foreground">Show a dataset’s training photos several times per epoch, so it counts for more. Test photos are never repeated.</p>
            {(datasets ?? []).map((d) => (
              <label key={d.id} className="flex items-center gap-3 text-sm">
                <span className="flex-1">{d.name}</span>
                <select value={draft.repeat[d.id] ?? 1} className="h-9 rounded-xl border border-border px-2"
                  onChange={(e) => { const n = Number(e.target.value); const repeat = { ...draft.repeat }; if (n > 1) repeat[d.id] = n; else delete repeat[d.id]; setDraft({ ...draft, repeat }); }}>
                  {Array.from({ length: MAX_REPEAT }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n === 1 ? 'once' : `${n} times`}</option>)}
                </select>
              </label>
            ))}
          </section>
        </div>

        {/* Preview */}
        <div className="space-y-5 min-w-0">
          {!datasets && !error && <p className="text-sm text-muted-foreground">Loading…</p>}
          {datasets && (
            <div className="rounded-3xl bg-white border border-border p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {datasets.map((d) => (
                  <button key={d.id} type="button" onClick={() => { setDatasetId(d.id); setSeed(1); }}
                    className={cn('h-9 px-4 rounded-xl text-sm font-bold border', datasetId === d.id ? 'border-primary bg-secondary' : 'border-border bg-white text-muted-foreground hover:text-foreground')}>
                    {d.name}
                  </button>
                ))}
                <button type="button" onClick={() => setSeed((s) => s + 1)} className="h-9 px-3 rounded-xl text-sm font-bold border border-border bg-white flex items-center gap-2 hover:border-primary/40">
                  <Shuffle size={14} /> Other photos
                </button>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {samples.map((s) => (
                  <button key={s.ref} type="button" onClick={() => setRef(s.ref)} title={`${s.boxes} labelled items`}
                    className={cn('relative shrink-0 h-20 w-20 rounded-xl overflow-hidden border-2 bg-[#0f2a31]', ref === s.ref ? 'border-primary' : 'border-transparent')}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/lab/image?dataset=${encodeURIComponent(datasetId!)}&ref=${encodeURIComponent(s.ref)}`} alt="" className="h-full w-full object-cover" loading="lazy" />
                    <span className="absolute bottom-0 right-0 bg-black/60 text-white text-[10px] font-bold px-1 rounded-tl">{s.boxes}</span>
                  </button>
                ))}
                {!samples.length && <p className="text-sm text-muted-foreground">No photos of this dataset are on this computer yet.</p>}
              </div>
              {figureUrl && (
                <div className="flex flex-wrap gap-2">
                  <a href={`${figureUrl}&download=1`} className="h-10 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center gap-2"><Download size={15} /> Download the whole figure (PNG)</a>
                  <a href={figureUrl} target="_blank" rel="noreferrer" className="h-10 px-4 rounded-xl border border-border bg-white text-sm font-bold flex items-center hover:border-primary/40">Open it</a>
                </div>
              )}
            </div>
          )}

          {ds && ref && GROUPS.map((g) => {
            const inGroup = steps.filter((s) => s.group === g.id);
            return (
              <section key={g.id} className="rounded-3xl bg-white border border-border p-5">
                <h2 className="font-black">{g.title}</h2>
                <p className="text-sm text-muted-foreground mb-4">{g.about}</p>
                {!inGroup.length && <p className="text-sm text-muted-foreground">No augmentation is switched on.</p>}
                <div className="grid gap-4 grid-cols-2 xl:grid-cols-3">
                  {inGroup.map((s) => (
                    <figure key={s.id} className="space-y-2">
                      <div className="aspect-square rounded-2xl bg-[#0f2a31] overflow-hidden flex items-center justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/lab/preprocess/step?dataset=${encodeURIComponent(ds.id)}&ref=${encodeURIComponent(ref)}&step=${s.id}${s.group === 'augment' ? augQuery : ''}`} alt={s.title} className="max-h-full max-w-full" loading="lazy" />
                      </div>
                      <figcaption>
                        <p className="text-sm font-bold">{s.title}</p>
                        <p className="text-xs text-muted-foreground">{s.caption}</p>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            );
          })}
          <p className="text-xs text-muted-foreground">The augmentation pictures show one example at the strength you set. Ultralytics picks a random strength up to that every time, so real training pictures differ. Test photos get none of this: they are only resized, so scores always measure the same photos.</p>
        </div>
      </div>
    </div>
  );
}
