import fs from 'node:fs';
import path from 'node:path';
import { FINAL_SETUP, retrainName } from '../final-setup';
import type { Pipeline } from '../pipeline';
import { buildRunNotebook } from '../notebook';
import { datasets, PATHS, readRelabels, writeAtomic } from './data';
import { getPipeline } from './pipelines';
import { downloadOutput, kaggleConfig, listOutput, pushNotebook, runStatus, type RunState } from './kaggle';

/** One training run started from the admin app (kept in ml/data/lab-runs.json, on this computer only). */
export interface Run {
  name: string;
  /** Model id (older runs may be another model than the final YOLO26 Small). */
  model: string;
  epochs: number;
  /** Picture size it trains at; missing on older runs (384). */
  imgsz?: number;
  /** Id of the preprocessing and augmentation recipe it used; missing on older runs (standard). */
  recipe?: string;
  datasets: string[];
  startedAt: number;
  state: RunState;
  detail: string | null;
  /** True once its results are in ml/baseline/experiments and its files in ml/data/models/<name>. */
  fetched: boolean;
  /** How often downloading the results of a finished run has failed. */
  fetchFailures?: number;
}

export function readRuns(): Run[] {
  if (!fs.existsSync(PATHS.runs)) return [];
  try {
    return (JSON.parse(fs.readFileSync(PATHS.runs, 'utf8')).runs ?? []) as Run[];
  } catch {
    return [];
  }
}
/**
 * Everything that talks to Kaggle and then writes lab-runs.json runs one at a time. The Train page (30 s) and the
 * run watcher (60 s) both call refreshRuns, and two overlapping calls could start or download the same run twice.
 * Kept on globalThis so every route bundle shares one line.
 */
const lock = globalThis as unknown as { __labRunsLock?: Promise<unknown> };
function exclusive<T>(job: () => Promise<T>): Promise<T> {
  const result = (lock.__labRunsLock ?? Promise.resolve()).then(job);
  lock.__labRunsLock = result.catch(() => undefined);
  return result;
}

function saveRuns(runs: Run[]) {
  writeAtomic(PATHS.runs, JSON.stringify({ runs }, null, 2) + '\n');
}
function updateRun(name: string, change: (r: Run) => void) {
  const runs = readRuns();
  const run = runs.find((r) => r.name === name);
  if (run) { change(run); saveRuns(runs); }
}

/** On a GPU or finishing up (results not downloaded yet). */
export const isRunning = (r: Run) => r.state === 'queued' || r.state === 'running' || r.state === 'unknown' || (r.state === 'complete' && !r.fetched);

function settingsFor(model: string, epochs: number, datasetIds: string[], experiment: string, imgsz: number, pipeline: Pipeline, urls: Record<string, string> = {}) {
  const all = datasets();
  const chosen = datasetIds.map((id) => {
    const ds = all.find((d) => d.id === id);
    if (!ds) throw new Error(`Unknown dataset: ${id}`);
    if (ds.source.type === 'upload') {
      if (!urls[id]) throw new Error(`${ds.name}: the photos were not uploaded for this run.`);
      return { ...ds, source: { type: 'upload' as const, url: urls[id] } };
    }
    return ds;
  });
  if (!chosen.length) throw new Error('Pick at least one dataset.');
  return { experiment, model, epochs, imgsz, pipeline, datasets: chosen, relabels: Object.fromEntries(chosen.map((d) => [d.id, readRelabels(d.id)])) };
}

function takenNames(): string[] {
  const files = fs.existsSync(PATHS.experiments) ? fs.readdirSync(PATHS.experiments).map((f) => f.replace(/\.json$/, '')) : [];
  return [...files, ...readRuns().map((r) => r.name)];
}

interface Options { /** Recipe id (default: standard). */ recipeId?: string; /** Download links for the datasets made on this computer, from uploadLinks(). */ urls?: Record<string, string> }

const kaggleSourcesOf = (datasetIds: string[]) =>
  datasets()
    .filter((d) => datasetIds.includes(d.id) && d.source.type === 'kaggle')
    .map((d) => (d.source as { dataset: string }).dataset);

/**
 * Starts the retrain on Kaggle: the locked setup (FINAL_SETUP) with the chosen recipe on the given datasets (the six public
 * ones, plus the approved SnapPick photos). One run at a time: Kaggle runs one version of the notebook at once.
 */
export function startRetrain(datasetIds: string[], opts: Options = {}): Promise<Run> {
  return exclusive(() => startRetrainNow(datasetIds, opts));
}
async function startRetrainNow(datasetIds: string[], opts: Options): Promise<Run> {
  const cfg = kaggleConfig();
  if (!cfg) throw new Error('Kaggle is not set up for the admin app yet (see the Train page).');
  if (readRuns().some((r) => isRunning(r))) throw new Error('A Kaggle run is still going. Wait for it to finish first.');
  const { model, epochs, imgsz } = FINAL_SETUP;
  const pipeline = getPipeline(opts.recipeId ?? FINAL_SETUP.recipe);
  const recipe = pipeline.id;
  const name = retrainName(takenNames(), recipe);
  const text = buildRunNotebook(fs.readFileSync(PATHS.notebook, 'utf8'), settingsFor(model, epochs, datasetIds, name, imgsz, pipeline, opts.urls));
  await pushNotebook(cfg, text, kaggleSourcesOf(datasetIds));
  const run: Run = { name, model, epochs, imgsz, recipe, datasets: datasetIds, startedAt: Date.now(), state: 'queued', detail: null, fetched: false };
  saveRuns([run, ...readRuns()]);
  return run;
}

const fetching = globalThis as unknown as { __labFetch?: Promise<void> | null };

/** Where each output file of a run goes; other files are ignored. */
export function outputTarget(runName: string, fileName: string): string[] {
  const base = path.posix.basename(fileName);
  const modelDir = path.join(PATHS.models, runName);
  if (fileName === `${runName}.json`) return [path.join(PATHS.experiments, `${runName}.json`), path.join(modelDir, base)];
  if (fileName === 'label_check/label_check.csv') return [path.join(modelDir, 'label_check.csv')];
  if ([`${runName}.tflite`, `${runName}_best.pt`, `${runName}_test_set.txt`].includes(fileName)) return [path.join(modelDir, base)];
  return [];
}

/** The run finished without a results file: trying the download again cannot help. */
class MissingResults extends Error {}

/** A download is tried this many times (about once a minute) before the run counts as failed. */
export const FETCH_ATTEMPTS = 30;

/**
 * What a failed download does to a finished run. A network problem leaves it "complete" so the next refresh tries again;
 * it is marked failed (so that a new run can start) only when there is nothing to download or it keeps failing.
 */
export function afterFetchError(run: Run, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  run.fetchFailures = (run.fetchFailures ?? 0) + 1;
  if (error instanceof MissingResults || run.fetchFailures >= FETCH_ATTEMPTS) {
    run.state = 'failed';
    run.detail = message;
  } else {
    run.detail = `Download failed, trying again (${run.fetchFailures} of ${FETCH_ATTEMPTS}): ${message}`;
  }
}

async function fetchResults(run: Run) {
  const cfg = kaggleConfig()!;
  const files = await listOutput(cfg);
  if (!files.some((f) => f.fileName === `${run.name}.json`)) {
    throw new MissingResults('The run finished but its results file is missing. Open the run on Kaggle to see what happened.');
  }
  // Everything is downloaded before anything is written, so Compare never lists a run whose model file did not arrive.
  const downloaded: { targets: string[]; data: Buffer }[] = [];
  for (const f of files) {
    const targets = outputTarget(run.name, f.fileName);
    if (targets.length) downloaded.push({ targets, data: await downloadOutput(f.url) });
  }
  for (const { targets, data } of downloaded) for (const t of targets) writeAtomic(t, data);
}

/** Asks Kaggle about the latest Kaggle run, downloads its results when it has finished. */
export function refreshRuns(): Promise<Run[]> {
  return exclusive(refreshNow);
}
async function refreshNow(): Promise<Run[]> {
  const cfg = kaggleConfig();
  const runs = readRuns();
  const current = runs.find((r) => isRunning(r));
  if (cfg && current) {
    if (current.state !== 'complete') {
      const { state, detail } = await runStatus(cfg, current.startedAt);
      current.state = state;
      current.detail = detail;
      // Re-read before writing: the run list may have changed while Kaggle was answering.
      updateRun(current.name, (r) => { r.state = state; r.detail = detail; });
    }
    if (current.state === 'complete' && !current.fetched) {
      fetching.__labFetch ??= fetchResults(current)
        .then(() => updateRun(current.name, (r) => { r.fetched = true; r.detail = null; }))
        // The run's files stay on Kaggle either way.
        .catch((e) => updateRun(current.name, (r) => afterFetchError(r, e)))
        .finally(() => { fetching.__labFetch = null; });
      await fetching.__labFetch;
    }
  }
  return readRuns();
}
