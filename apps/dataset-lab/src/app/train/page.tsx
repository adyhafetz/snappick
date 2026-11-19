'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Loader2, Play, Upload, XCircle } from 'lucide-react';
import { DEFAULT_IMAGE_SIZE, DEFAULT_LENGTH, DEFAULT_MODEL, IMAGE_SIZES } from '@/lib/models';
import { DEFAULT_PIPELINE } from '@/lib/pipeline';
import { cn } from '@/lib/utils';

type Platform = 'kaggle' | 'colab';
interface Model { id: string; name: string; sizeMb: number; measured: boolean }
interface Length { epochs: number; name: string }
interface DatasetPick { id: string; name: string; ready: number; waitingPhotos: number; available: boolean }
interface Run { name: string; model: string; epochs: number; platform?: Platform; startedAt: number; state: string; detail: string | null; fetched: boolean }
interface PipelineChoice { id: string; name: string; about: string; builtin: boolean }
interface TrainData { warning: string | null; kaggle: { url: string } | null; models: Model[]; lengths: Length[]; pipelines: PipelineChoice[]; datasets: DatasetPick[]; runs: Run[] }

const STATE: Record<string, string> = {
  queued: 'Queued: waiting for a free Kaggle GPU', running: 'Training', unknown: 'Checking', complete: 'Getting results', failed: 'Failed',
};
const PLATFORMS: { id: Platform; name: string }[] = [{ id: 'kaggle', name: 'Kaggle' }, { id: 'colab', name: 'Colab' }];

const platformOf = (r: Run): Platform => r.platform ?? 'kaggle';
const isActive = (r: Run) => ['queued', 'running', 'unknown'].includes(r.state) || (r.state === 'complete' && !r.fetched);

function duration(ms: number) {
  const m = Math.max(0, Math.floor(ms / 60000));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className={cn('text-left rounded-2xl border px-4 py-3 bg-white transition-colors', selected ? 'border-primary ring-2 ring-primary/30' : 'border-border hover:border-primary/40')}>
      {children}
    </button>
  );
}

function saveFile(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/x-ipynb+json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function RunCard({ run, kaggleUrl, onChanged, onError }: { run: Run; kaggleUrl: string | null; onChanged: () => Promise<void>; onError: (m: string) => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const active = isActive(run);
  const colab = platformOf(run) === 'colab';
  const waitingForColab = colab && active;

  async function call(url: string, init: RequestInit) {
    setBusy(true);
    try {
      const r = await fetch(url, init);
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      await onChanged();
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }
  function addResults(file: File) {
    const form = new FormData();
    form.append('file', file);
    void call('/api/train/results', { method: 'POST', body: form });
  }

  return (
    <div className="rounded-3xl bg-white border border-border p-5">
      <div className="flex items-center gap-3">
        {run.state === 'failed' ? <XCircle className="text-destructive shrink-0" size={22} />
          : run.fetched ? <CheckCircle2 className="text-primary shrink-0" size={22} />
          : <Loader2 className="text-primary shrink-0 animate-spin" size={22} />}
        <div className="flex-1 min-w-0">
          <p className="font-black">{run.name}</p>
          <p className="text-sm text-muted-foreground">
            {colab ? 'Colab' : 'Kaggle'} · {run.fetched ? 'Done' : waitingForColab ? 'Waiting for its results' : STATE[run.state] ?? run.state}
            {active && ` · ${duration(Date.now() - run.startedAt)}`}
            {run.detail && <span className={run.state === 'failed' ? 'text-destructive' : ''}> · {run.detail}</span>}
          </p>
        </div>
        {run.fetched && <Link href="/results" className="text-sm font-bold text-primary">See results</Link>}
        {active && !colab && kaggleUrl && <a href={kaggleUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-muted-foreground">View on Kaggle</a>}
      </div>

      {waitingForColab && (
        <>
          <ol className="mt-4 ml-5 list-decimal space-y-1 text-sm text-muted-foreground">
            <li>Open <a href="https://colab.research.google.com/" target="_blank" rel="noreferrer" className="font-bold text-primary">Colab</a>, then File → Upload notebook → <span className="font-bold text-foreground">{run.name}.ipynb</span> (in your Downloads).</li>
            <li>First time only: Secrets (key icon on the left) → add <span className="font-mono text-xs">KAGGLE_USERNAME</span> and <span className="font-mono text-xs">KAGGLE_KEY</span>, and allow notebook access.</li>
            <li>Check Runtime → Change runtime type is <span className="font-bold text-foreground">T4 GPU</span>, then Runtime → Run all. Keep the tab open.</li>
            <li>When it finishes, <span className="font-bold text-foreground">{run.name}_results.zip</span> downloads. Add it here.</li>
          </ol>
          <div className="mt-4 flex gap-2">
            <input ref={fileInput} type="file" accept=".zip" className="hidden" onChange={(e) => e.target.files?.[0] && addResults(e.target.files[0])} />
            <button type="button" disabled={busy} onClick={() => fileInput.current?.click()}
              className="h-10 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50">
              <Upload size={15} /> {busy ? 'Adding…' : 'Add results'}
            </button>
            <button type="button" disabled={busy}
              onClick={() => void call('/api/train/cancel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: run.name }) })}
              className="h-10 px-4 rounded-xl border border-border bg-white text-sm font-bold text-muted-foreground hover:text-destructive disabled:opacity-50">
              Cancel
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function TrainPage() {
  const [data, setData] = useState<TrainData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [platform, setPlatform] = useState<Platform>('kaggle');
  const [model, setModel] = useState<string>(DEFAULT_MODEL);
  const [epochs, setEpochs] = useState<number>(DEFAULT_LENGTH);
  const [imgsz, setImgsz] = useState<number>(DEFAULT_IMAGE_SIZE);
  const [pipeline, setPipeline] = useState<string>(DEFAULT_PIPELINE);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch('/api/train');
    const body = await r.json();
    if (!r.ok) setError(body.error);
    else {
      setData(body);
      setPicked((p) => p ?? body.datasets.filter((d: DatasetPick) => d.available).map((d: DatasetPick) => d.id));
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const runs = data?.runs ?? [];
  const shown = runs.some(isActive) ? runs.filter(isActive) : runs.slice(0, 1);
  const past = runs.filter((r) => !shown.includes(r));
  const kaggleBusy = runs.some((r) => platformOf(r) === 'kaggle' && isActive(r));
  // Refreshes while any run is going: Kaggle runs change state, and every run's time keeps counting.
  const anyActive = runs.some(isActive);
  useEffect(() => {
    if (!anyActive) return;
    const t = setInterval(() => void load(), 30_000);
    return () => clearInterval(t);
  }, [anyActive, load]);

  async function start() {
    setStarting(true);
    setError(null);
    try {
      const r = await fetch('/api/train', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model, epochs, imgsz, pipeline, datasets: picked, platform }) });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      if (platform === 'colab') saveFile(`${body.run.name}.ipynb`, body.notebook);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setStarting(false);
    }
  }

  const photos = (data?.datasets ?? []).filter((d) => picked?.includes(d.id)).reduce((n, d) => n + d.ready, 0);
  const blocked = platform === 'kaggle' && (!data?.kaggle || kaggleBusy);

  return (
    <div className="animate-appear space-y-5">
      <h1 className="text-2xl font-black tracking-tight">Train</h1>
      {error && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {data?.warning && <p className="rounded-2xl bg-amber-500/10 border border-amber-500/20 p-3 text-sm text-amber-800">{data.warning}</p>}
      {data && !data.kaggle && platform === 'kaggle' && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive">Kaggle is not connected: add KAGGLE_USERNAME and KAGGLE_KEY to apps/dataset-lab/.env.local and restart.</p>}
      {!data && !error && <p className="text-sm text-muted-foreground">Loading…</p>}

      {shown.map((r) => <RunCard key={r.name} run={r} kaggleUrl={data?.kaggle?.url ?? null} onChanged={load} onError={setError} />)}

      {data && (
        <div className="rounded-3xl bg-white border border-border p-5 space-y-5">
          <div>
            <p className="text-sm font-bold mb-2">Train on</p>
            <div className="grid gap-2 grid-cols-2 max-w-xs">
              {PLATFORMS.map((p) => (
                <Choice key={p.id} selected={platform === p.id} onClick={() => setPlatform(p.id)}>
                  <p className="text-sm font-bold">{p.name}</p>
                </Choice>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-bold mb-2">Model</p>
            <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
              {data.models.map((m) => (
                <Choice key={m.id} selected={model === m.id} onClick={() => setModel(m.id)}>
                  <p className="text-sm font-bold">{m.name}</p>
                  <p className="text-xs text-muted-foreground">{m.measured ? '' : '~'}{m.sizeMb} MB</p>
                </Choice>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-bold mb-2">Length</p>
            <div className="grid gap-2 grid-cols-3 max-w-md">
              {data.lengths.map((l) => (
                <Choice key={l.epochs} selected={epochs === l.epochs} onClick={() => setEpochs(l.epochs)}>
                  <p className="text-sm font-bold">{l.name}</p>
                </Choice>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-bold mb-2">Picture size</p>
            <div className="grid gap-2 grid-cols-2 max-w-md">
              {IMAGE_SIZES.map((s) => (
                <Choice key={s} selected={imgsz === s} onClick={() => setImgsz(s)}>
                  <p className="text-sm font-bold">{s} px{s === DEFAULT_IMAGE_SIZE ? ' (the app today)' : ''}</p>
                  <p className="text-xs text-muted-foreground">{s === DEFAULT_IMAGE_SIZE ? 'Fastest scans' : 'Small items in wide shots; slower training and scans, and the app needs a manifest update'}</p>
                </Choice>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-bold mb-2">Preprocessing and augmentation pipeline</p>
            <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 max-w-2xl">
              {data.pipelines.map((r) => (
                <Choice key={r.id} selected={pipeline === r.id} onClick={() => setPipeline(r.id)}>
                  <p className="text-sm font-bold">{r.name}</p>
                  <p className="text-xs text-muted-foreground">{r.about}</p>
                </Choice>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-2">Test photos stay the same, so scores are comparable. <Link href="/preprocess" className="font-bold text-primary">Build your own in step 3 (Preprocess)</Link>.</p>
          </div>

          <div>
            <p className="text-sm font-bold mb-2">Datasets</p>
            <div className="space-y-2">
              {data.datasets.map((d) => (
                <label key={d.id} className={cn('flex items-center gap-3 text-sm', !d.available && 'opacity-50')}>
                  <input type="checkbox" disabled={!d.available} checked={!!picked?.includes(d.id)} className="h-4 w-4 accent-[#19806d]"
                    onChange={(e) => setPicked((p) => (e.target.checked ? [...(p ?? []), d.id] : (p ?? []).filter((x) => x !== d.id)))} />
                  <span className="flex-1">{d.name}</span>
                  <span className="text-muted-foreground text-xs">{d.available ? `${d.ready.toLocaleString()} photos` : 'not downloaded'}</span>
                </label>
              ))}
            </div>
          </div>

          <button type="button" onClick={() => void start()} disabled={blocked || starting || !photos}
            className="h-11 px-6 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50">
            {platform === 'colab' ? <Download size={15} /> : <Play size={15} />}
            {platform === 'kaggle' && kaggleBusy ? 'Training in progress'
              : starting ? 'Starting…'
              : platform === 'colab' ? `Get Colab notebook · ${photos.toLocaleString()} photos`
              : `Start training · ${photos.toLocaleString()} photos`}
          </button>
        </div>
      )}

      {past.length > 0 && (
        <div className="rounded-3xl bg-white border border-border p-5">
          <p className="text-sm font-bold mb-2">Past runs</p>
          <ul className="text-sm space-y-1">
            {past.map((r) => (
              <li key={r.name} className="flex justify-between gap-3">
                <span>{r.name}</span>
                <span className="text-muted-foreground">
                  {platformOf(r) === 'colab' ? 'Colab' : 'Kaggle'} · {r.fetched ? 'Done' : r.detail === 'Cancelled' ? 'Cancelled' : STATE[r.state] ?? r.state} · {new Date(r.startedAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
