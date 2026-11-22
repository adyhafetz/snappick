'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Save, Shuffle, Trash2 } from 'lucide-react';
import { AUGMENTATIONS, BUILTIN_PIPELINES, DEFAULT_AUGMENT, DEFAULT_PIPELINE, isOn, type AugDef, type Augment, type Pipeline } from '@/lib/lab/pipeline';
import { cn } from '@/lib/utils';

interface DatasetInfo { id: string; name: string }
interface Sample { ref: string; boxes: number }
interface Draft { name: string; augment: Augment; repeat: Record<string, number> }

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
// The repeat settings (how often a dataset's photos are shown) belong to Train, so a recipe only carries them along unchanged.
const fromPipeline = (p: Pipeline): Draft => ({ name: p.builtin ? `${p.name} (copy)` : p.name, augment: { ...p.augment }, repeat: { ...p.repeat } });

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={cn('h-6 w-11 rounded-full p-0.5 transition-colors shrink-0', on ? 'bg-primary' : 'bg-border')}>
      <span className={cn('block h-5 w-5 rounded-full bg-white shadow transition-transform', on && 'translate-x-5')} />
    </button>
  );
}

function Change({ def, augment, setAugment }: { def: AugDef; augment: Augment; setAugment: (a: Augment) => void }) {
  const on = isOn(def, augment);
  const memory = useRef<Augment>({});
  const toggle = (v: boolean) => {
    const next = { ...augment };
    for (const p of def.params) {
      if (!v) { memory.current[p.key] = augment[p.key]; next[p.key] = 0; }
      // Back on: the last value, else the usual value, else a gentle start (a quarter of the range, on the slider's step).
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
          <span className="w-36 shrink-0 text-muted-foreground">{p.label}</span>
          <input type="range" min={p.min} max={p.max} step={p.step} value={augment[p.key] ?? p.default} className="flex-1 accent-[#19806d]"
            onChange={(e) => setAugment({ ...augment, [p.key]: Number(e.target.value) })} />
          <span className="w-14 text-right font-mono">{augment[p.key] ?? p.default}</span>
        </label>
      ))}
    </div>
  );
}

export default function RecipePage() {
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

  // The pictures follow the sliders, a moment after they stop moving.
  useEffect(() => {
    const t = setTimeout(() => setPreview(draft.augment), 400);
    return () => clearTimeout(t);
  }, [draft.augment]);

  const selected = pipelines.find((p) => p.id === selectedId) ?? null;
  const dirty = !!selected && !same(draft.augment, selected.augment);
  const augQuery = `&aug=${encodeURIComponent(JSON.stringify(preview))}`;
  const switchedOn = useMemo(() => AUGMENTATIONS.filter((a) => isOn(a, preview)), [preview]);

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
      setNote(`Saved as “${body.pipeline.name}”. You can pick it on the Train page.`);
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

  const enc = encodeURIComponent;
  const stepUrl = (step: string, withAug: boolean) => `/api/lab/preprocess/step?dataset=${enc(datasetId ?? '')}&ref=${enc(ref ?? '')}&step=${step}${withAug ? augQuery : ''}`;
  const figureUrl = ref && datasetId ? `/api/lab/preprocess/figure?dataset=${enc(datasetId)}&ref=${enc(ref)}${augQuery}&name=${enc(draft.name)}&download=1` : null;

  return (
    <div className="animate-appear space-y-5">
      <div>
        <h1 className="text-2xl font-black tracking-tight">Recipe</h1>
        <p className="text-sm text-muted-foreground mt-1 max-w-3xl">
          While it trains, the model sees every photo many times. A recipe says how those training photos are randomly changed each time (mirrored, tilted, recoloured…), so the model learns from more variety than the photos alone.
          Switch a change on to see it on a real photo. Test photos are never changed, so scores stay comparable. Pick the recipe you want on the <Link href="/train" className="font-bold text-primary">Train page</Link>.
        </p>
      </div>
      {error && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {note && <p className="rounded-2xl bg-primary/10 border border-primary/20 p-3 text-sm font-semibold text-primary">{note}</p>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] items-start">
        <div className="space-y-4">
          <section className="rounded-3xl bg-white border border-border p-5 space-y-3">
            <h2 className="font-black">Start from</h2>
            <div className="flex flex-wrap gap-2">
              {pipelines.map((p) => (
                <button key={p.id} type="button" onClick={() => pick(p.id)}
                  className={cn('h-9 px-3 rounded-xl text-sm font-bold border', selectedId === p.id ? 'border-primary bg-secondary' : 'border-border bg-white text-muted-foreground hover:text-foreground')}>
                  {p.name}
                </button>
              ))}
            </div>
            {selected && <p className="text-xs text-muted-foreground">{selected.about}</p>}
            <label className="block text-xs font-bold text-muted-foreground">Name
              <input value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="mt-1 w-full h-10 rounded-xl border border-border px-3 text-sm font-normal text-foreground" />
            </label>
            {selected?.builtin && <p className="text-xs text-muted-foreground">Built-in recipes cannot be changed. Change the switches, give it a new name and save.</p>}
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
            <h2 className="font-black">Changes</h2>
            {AUGMENTATIONS.map((def) => <Change key={def.id} def={def} augment={draft.augment} setAugment={(augment) => setDraft({ ...draft, augment })} />)}
          </section>

          <p className="text-xs text-muted-foreground px-1">
            Every photo, training or not, is also turned upright, cut to its centre square where the dataset needs it and resized to 384 px, the same way the phone does it. That part is fixed so training and the app see the same kind of picture.
          </p>
        </div>

        <div className="space-y-4 min-w-0 lg:sticky lg:top-4">
          {!datasets && !error && <p className="text-sm text-muted-foreground">Loading…</p>}
          {datasets && (
            <div className="rounded-3xl bg-white border border-border p-5 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs font-bold text-muted-foreground flex items-center gap-2">Example photo from
                  <select value={datasetId ?? ''} onChange={(e) => { setDatasetId(e.target.value); setSeed(1); }}
                    className="h-9 rounded-xl border border-border bg-white px-2 text-sm font-bold text-foreground">
                    {datasets.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </label>
                <button type="button" onClick={() => setSeed((s) => s + 1)} className="h-9 px-3 rounded-xl text-sm font-bold border border-border bg-white flex items-center gap-2 hover:border-primary/40">
                  <Shuffle size={14} /> Other photos
                </button>
                {figureUrl && <a href={figureUrl} className="h-9 px-3 rounded-xl text-sm font-bold border border-border bg-white flex items-center gap-2 hover:border-primary/40 sm:ml-auto"><Download size={14} /> Save as a picture</a>}
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {samples.map((s) => (
                  <button key={s.ref} type="button" onClick={() => setRef(s.ref)}
                    className={cn('shrink-0 h-16 w-16 rounded-xl overflow-hidden border-2 bg-[#0f2a31]', ref === s.ref ? 'border-primary' : 'border-transparent')}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/lab/image?dataset=${enc(datasetId!)}&ref=${enc(s.ref)}`} alt="" className="h-full w-full object-cover" loading="lazy" />
                  </button>
                ))}
                {!samples.length && <p className="text-sm text-muted-foreground">No photos of this dataset are on this computer yet. Get them on the Data page.</p>}
              </div>
            </div>
          )}

          {datasetId && ref && (
            <div className="rounded-3xl bg-white border border-border p-5">
              <div className="grid gap-4 grid-cols-2 xl:grid-cols-3">
                <figure className="space-y-2">
                  <div className="aspect-square rounded-2xl bg-[#0f2a31] overflow-hidden flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={stepUrl('train-input', false)} alt="The photo as the model gets it before any change" className="max-h-full max-w-full" />
                  </div>
                  <figcaption><p className="text-sm font-bold">Original</p><p className="text-xs text-muted-foreground">The photo, labelled and resized, with no change.</p></figcaption>
                </figure>
                {switchedOn.map((a) => (
                  <figure key={a.id} className="space-y-2">
                    <div className="aspect-square rounded-2xl bg-[#0f2a31] overflow-hidden flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={stepUrl(`aug-${a.id}`, true)} alt={a.title} className="max-h-full max-w-full" loading="lazy" />
                    </div>
                    <figcaption><p className="text-sm font-bold">{a.title}</p><p className="text-xs text-muted-foreground">One example at the strength you set.</p></figcaption>
                  </figure>
                ))}
              </div>
              {!switchedOn.length && <p className="text-sm text-muted-foreground mt-4">No change is switched on, so training uses the photos as they are. Switch one on to see it here.</p>}
              <p className="text-xs text-muted-foreground mt-4">Real training picks a random strength up to the one you set, every time a photo is shown.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
