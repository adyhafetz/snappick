'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Play, XCircle } from 'lucide-react';

interface Run { name: string; model: string; epochs: number; startedAt: number; state: string; detail: string | null; fetched: boolean }
interface Setup { modelName: string; epochs: number; imgsz: number; batch: number; seed: number; recipe: string; publicDatasets: number }
interface Recipe { id: string; name: string; about: string }
interface TrainData { warning: string | null; kaggle: { url: string } | null; setup: Setup; snappick: { approved: number; waiting: number }; runs: Run[]; recipes: Recipe[] }

const STATE: Record<string, string> = {
  queued: 'Queued: waiting for a free Kaggle GPU', running: 'Training', unknown: 'Checking', complete: 'Getting results', failed: 'Failed',
};

const isRunning = (r: Run) => ['queued', 'running', 'unknown'].includes(r.state) || (r.state === 'complete' && !r.fetched);

function duration(ms: number) {
  const m = Math.max(0, Math.floor(ms / 60000));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

function RunCard({ run, kaggleUrl }: { run: Run; kaggleUrl: string | null }) {
  return (
    <div className="rounded-3xl bg-white border border-border p-5">
      <div className="flex items-center gap-3">
        {run.state === 'failed' ? <XCircle className="text-destructive shrink-0" size={22} />
          : run.fetched ? <CheckCircle2 className="text-primary shrink-0" size={22} />
          : <Loader2 className="text-primary shrink-0 animate-spin" size={22} />}
        <div className="flex-1 min-w-0">
          <p className="font-black">{run.name}</p>
          <p className="text-sm text-muted-foreground">
            {run.fetched ? 'Done' : STATE[run.state] ?? run.state}
            {isRunning(run) && ` · ${duration(Date.now() - run.startedAt)}`}
            {run.detail && <span className={run.state === 'failed' ? 'text-destructive' : ''}> · {run.detail}</span>}
          </p>
        </div>
        {run.fetched && <Link href="/results" className="text-sm font-bold text-primary">See results</Link>}
        {isRunning(run) && kaggleUrl && <a href={kaggleUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-muted-foreground">View on Kaggle</a>}
      </div>
      {isRunning(run) && (
        <p className="mt-3 text-xs text-muted-foreground">To stop a run that is already training, cancel it on Kaggle (Version History, the menu next to the running version, Cancel). Kaggle&apos;s API has no cancel.</p>
      )}
    </div>
  );
}

export default function TrainPage() {
  const [data, setData] = useState<TrainData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [recipeId, setRecipeId] = useState('standard');

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/lab/train');
      const body = await r.json();
      if (!r.ok) setError(body.error);
      else { setError(null); setData(body); }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const runs = data?.runs ?? [];
  const shown = runs.some(isRunning) ? runs.filter(isRunning) : runs.slice(0, 1);
  const past = runs.filter((r) => !shown.includes(r));
  const busyOnKaggle = runs.some(isRunning);
  // Refreshes while a run is going: it changes state and, when finished, its results download.
  useEffect(() => {
    if (!busyOnKaggle) return;
    const t = setInterval(() => void load(), 30_000);
    return () => clearInterval(t);
  }, [busyOnKaggle, load]);

  const approved = data?.snappick.approved ?? 0;
  const ready = !!data?.kaggle && !busyOnKaggle && !starting && approved > 0;

  const recipe = data?.recipes.find((r) => r.id === recipeId) ?? data?.recipes.find((r) => r.id === data.setup.recipe);

  async function start() {
    setStarting(true);
    setError(null);
    setConfirming(false);
    try {
      const r = await fetch('/api/lab/train', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recipe: recipe?.id }) });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      // Tells the run watcher (which stops asking while nothing runs) to start asking again.
      window.dispatchEvent(new Event('lab-runs-changed'));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="animate-appear space-y-5">
      <div>
        <h1 className="text-2xl font-black tracking-tight">Train</h1>
        <p className="text-sm text-muted-foreground mt-1">The detector is final. A retrain is the same setup as before plus the SnapPick photos you approved; you can choose the recipe.</p>
      </div>
      {error && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm font-semibold text-destructive">{error}</p>}
      {data?.warning && <p className="rounded-2xl bg-amber-500/10 border border-amber-500/20 p-3 text-sm text-amber-800">{data.warning}</p>}
      {data && !data.kaggle && <p className="rounded-2xl bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive">Kaggle is not connected: add KAGGLE_USERNAME and KAGGLE_KEY to apps/admin/.env.local and restart the admin app.</p>}
      {!data && !error && <p className="text-sm text-muted-foreground">Loading…</p>}

      {shown.map((r) => <RunCard key={r.name} run={r} kaggleUrl={data?.kaggle?.url ?? null} />)}

      {data && (
        <div className="rounded-3xl bg-white border border-border p-5 space-y-4">
          <div>
            <p className="text-sm font-bold">Locked setup</p>
            <dl className="mt-2 grid gap-x-8 gap-y-1.5 text-sm sm:grid-cols-2">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Model</dt><dd className="font-bold">{data.setup.modelName}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Training</dt><dd className="font-bold">{data.setup.epochs} rounds, stops early if no gain</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Picture size</dt><dd className="font-bold">{data.setup.imgsz} px</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Batch, seed</dt><dd className="font-bold">{data.setup.batch}, {data.setup.seed}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Public datasets</dt><dd className="font-bold">{data.setup.publicDatasets}, all of them</dd></div>
            </dl>
          </div>
          <label className="block text-sm">
            <span className="font-bold">Recipe</span>
            <select value={recipe?.id ?? ''} onChange={(e) => setRecipeId(e.target.value)}
              className="mt-1.5 block h-11 w-full rounded-xl border border-border bg-white px-3 text-sm font-semibold">
              {data.recipes.map((r) => <option key={r.id} value={r.id}>{r.name}{r.id === data.setup.recipe ? ' (used by the study)' : ''}</option>)}
            </select>
            <span className="mt-1 block text-xs text-muted-foreground">{recipe?.about} <Link href="/recipe" className="font-bold text-primary">Make or change recipes</Link></span>
          </label>
          <div className="rounded-2xl bg-secondary/60 px-4 py-3 text-sm">
            <p><span className="font-black tabular-nums">{approved.toLocaleString()}</span> approved SnapPick photos will be added.
              {data.snappick.waiting > 0 && <> {data.snappick.waiting.toLocaleString()} more are <Link href="/review" className="font-bold text-primary">waiting in Review</Link> and will not be used.</>}
            </p>
            {approved === 0 && <p className="mt-1 text-xs text-muted-foreground">Approve at least one photo in <Link href="/review" className="font-bold text-primary">Review</Link> to retrain.</p>}
          </div>
          <button type="button" onClick={() => setConfirming(true)} disabled={!ready}
            className="h-11 px-6 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50">
            <Play size={15} />
            {busyOnKaggle ? 'Training in progress' : starting ? 'Starting…' : 'Retrain the detector'}
          </button>
        </div>
      )}

      {confirming && data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Confirm retrain">
          <div className="max-w-md w-full max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <h2 className="text-xl font-black tracking-tight">Retrain the detector?</h2>
            <dl className="text-sm space-y-1.5">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Model</dt><dd className="font-bold text-right">{data.setup.modelName}, {data.setup.epochs} rounds, {data.setup.imgsz} px</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Photos</dt><dd className="font-bold text-right">the {data.setup.publicDatasets} public datasets + {approved.toLocaleString()} SnapPick photos</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Recipe</dt><dd className="font-bold text-right">{recipe?.name}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Where</dt><dd className="font-bold">Kaggle (your free GPU hours)</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">About</dt><dd className="font-bold">2 h</dd></div>
            </dl>
            <p className="text-xs text-muted-foreground">Some of the SnapPick photos are kept back as test photos, so the overall score is on a slightly different test set than the earlier runs. Compare says so and still compares the six public datasets one to one. The approved photos are packed now, so photos approved later are not part of this run.</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirming(false)} className="flex-1 h-11 rounded-xl border border-border bg-white text-sm font-bold">Back</button>
              <button type="button" onClick={() => void start()} className="flex-1 h-11 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold">Start</button>
            </div>
          </div>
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
                  {r.fetched ? 'Done' : STATE[r.state] ?? r.state} · {new Date(r.startedAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
