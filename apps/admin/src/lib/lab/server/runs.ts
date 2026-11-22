import fs from 'node:fs';
import path from 'node:path';
import { unzipSync } from 'fflate';
import { DEFAULT_IMAGE_SIZE, MODELS, runName, type ModelId } from '../models';
import { DEFAULT_PIPELINE, withRepeat, type Pipeline } from '../pipeline';
import { buildRunNotebook, type Platform } from '../notebook';
import { runInResultsZip } from '../results-zip';
import { datasets, PATHS, readRelabels, writeAtomic } from './data';
import { getPipeline } from './pipelines';
import { downloadOutput, kaggleConfig, listOutput, pushNotebook, runStatus, type RunState } from './kaggle';

/** One training run started from the admin app (kept in ml/data/lab-runs.json, on this computer only). */
export interface Run {
  name: string;
  model: ModelId;
  epochs: number;
  /** Picture size it trains at; missing on older runs (384). */
  imgsz?: number;
  /** Id of the preprocessing and augmentation recipe it used; missing on older runs (standard). */
  recipe?: string;
  /** How many times each dataset's photos were shown per epoch, when the person changed it for this run (missing: the recipe's own). */
  repeat?: Record<string, number>;
  /** Runs started together to compare models on exactly the same data and settings share this id. */
  group?: string;
  /** Where it trains; missing on runs from before Colab was added (those ran on Kaggle). */
  platform?: Platform;
  datasets: string[];
  startedAt: number;
  /** A Colab run stays "running" until you add its results file. A "waiting" run is next in line in its group. */
  state: RunState;
  detail: string | null;
  /** True once its results are in ml/baseline/experiments and its files in ml/data/models/<name>. */
  fetched: boolean;
}

export const platformOf = (r: Run): Platform => r.platform ?? 'kaggle';

export function readRuns(): Run[] {
  if (!fs.existsSync(PATHS.runs)) return [];
  try {
    return (JSON.parse(fs.readFileSync(PATHS.runs, 'utf8')).runs ?? []) as Run[];
  } catch {
    return [];
  }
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
/** Running, or still waiting for its turn. */
export const isActive = (r: Run) => r.state === 'waiting' || isRunning(r);

function settingsFor(model: ModelId, epochs: number, datasetIds: string[], experiment: string, imgsz: number, pipeline: Pipeline, urls: Record<string, string> = {}) {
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

interface Options { imgsz?: number; pipelineId?: string; repeat?: Record<string, number>; /** Download links for the datasets made on this computer, from uploadLinks(). */ urls?: Record<string, string> }

function notebookFor(model: ModelId, epochs: number, datasetIds: string[], platform: Platform, name: string, imgsz: number, pipeline: Pipeline, urls?: Record<string, string>) {
  return buildRunNotebook(fs.readFileSync(PATHS.notebook, 'utf8'), settingsFor(model, epochs, datasetIds, name, imgsz, pipeline, urls), platform);
}

const kaggleSourcesOf = (datasetIds: string[]) =>
  datasets()
    .filter((d) => datasetIds.includes(d.id) && d.source.type === 'kaggle')
    .map((d) => (d.source as { dataset: string }).dataset);

const queueFile = (name: string) => path.join(PATHS.queue, `${name}.ipynb`);

/** Starts a run on Kaggle (one at a time: Kaggle runs one version of the notebook at once). */
export async function startRun(model: ModelId, epochs: number, datasetIds: string[], opts: Options = {}): Promise<Run> {
  const cfg = kaggleConfig();
  if (!cfg) throw new Error('Kaggle is not set up for the admin app yet (see the Train page).');
  const runs = readRuns();
  if (runs.some((r) => platformOf(r) === 'kaggle' && isActive(r))) throw new Error('A Kaggle run is still going or waiting. Wait for it to finish first.');
  const imgsz = opts.imgsz ?? DEFAULT_IMAGE_SIZE;
  const pipelineId = opts.pipelineId ?? DEFAULT_PIPELINE;
  const pipeline = withRepeat(getPipeline(pipelineId), opts.repeat);
  const name = runName(model, epochs, takenNames(), imgsz, pipelineId);
  const text = notebookFor(model, epochs, datasetIds, 'kaggle', name, imgsz, pipeline, opts.urls);
  await pushNotebook(cfg, text, kaggleSourcesOf(datasetIds));
  const run: Run = { name, model, epochs, imgsz, recipe: pipelineId, ...(opts.repeat ? { repeat: opts.repeat } : {}), platform: 'kaggle', datasets: datasetIds, startedAt: Date.now(), state: 'queued', detail: null, fetched: false };
  saveRuns([run, ...runs]);
  return run;
}

/**
 * Trains several models on exactly the same photos, labels, recipe and settings, one after another on Kaggle.
 * Every run's notebook is built now and saved, so a label change made while the group is running cannot make the
 * models differ. The first run starts at once; each next one starts when the one before has finished and its results are in.
 */
export async function startGroup(models: ModelId[], epochs: number, datasetIds: string[], opts: Options = {}): Promise<Run[]> {
  const cfg = kaggleConfig();
  if (!cfg) throw new Error('Kaggle is not set up for the admin app yet (see the Train page).');
  const unique = [...new Set(models)];
  if (unique.length < 2) throw new Error('Pick at least two models to compare.');
  const known = new Set<string>(MODELS.map((m) => m.id));
  if (!unique.every((m) => known.has(m))) throw new Error('Unknown model.');
  const runs = readRuns();
  if (runs.some((r) => platformOf(r) === 'kaggle' && isActive(r))) throw new Error('A Kaggle run is still going or waiting. Wait for it to finish first.');
  const imgsz = opts.imgsz ?? DEFAULT_IMAGE_SIZE;
  const pipelineId = opts.pipelineId ?? DEFAULT_PIPELINE;
  const pipeline = withRepeat(getPipeline(pipelineId), opts.repeat);
  const group = `group-${Date.now().toString(36)}`;
  const taken = takenNames();
  const created: { run: Run; text: string }[] = [];
  const now = Date.now();
  unique.forEach((model, i) => {
    const name = runName(model, epochs, [...taken, ...created.map((c) => c.run.name)], imgsz, pipelineId);
    const text = notebookFor(model, epochs, datasetIds, 'kaggle', name, imgsz, pipeline, opts.urls);
    created.push({
      text,
      run: { name, model, epochs, imgsz, recipe: pipelineId, ...(opts.repeat ? { repeat: opts.repeat } : {}), group, platform: 'kaggle', datasets: datasetIds, startedAt: now + i, state: 'waiting', detail: null, fetched: false },
    });
  });
  // Start the first one; if Kaggle refuses, nothing was saved.
  await pushNotebook(cfg, created[0].text, kaggleSourcesOf(datasetIds));
  created[0].run.state = 'queued';
  created[0].run.startedAt = Date.now();
  for (const c of created.slice(1)) writeAtomic(queueFile(c.run.name), c.text);
  saveRuns([...created.map((c) => c.run).reverse(), ...runs]);
  return created.map((c) => c.run);
}

/** Sends the next waiting run to Kaggle when nothing else is running there. */
async function startNextWaiting(): Promise<void> {
  const cfg = kaggleConfig();
  const runs = readRuns();
  if (!cfg || runs.some((r) => platformOf(r) === 'kaggle' && isRunning(r))) return;
  const next = runs.filter((r) => r.state === 'waiting').sort((a, b) => a.startedAt - b.startedAt)[0];
  if (!next) return;
  try {
    const file = queueFile(next.name);
    if (!fs.existsSync(file)) throw new Error('The saved notebook for this run is missing.');
    await pushNotebook(cfg, fs.readFileSync(file, 'utf8'), kaggleSourcesOf(next.datasets));
    updateRun(next.name, (r) => { r.state = 'queued'; r.startedAt = Date.now(); r.detail = null; });
    fs.rmSync(file, { force: true });
  } catch (e) {
    updateRun(next.name, (r) => { r.state = 'failed'; r.detail = e instanceof Error ? e.message : String(e); });
  }
}

/** Takes a waiting run out of its group's line. A run already on Kaggle is stopped on Kaggle itself. */
export function cancelWaitingRun(name: string) {
  const run = readRuns().find((r) => r.name === name);
  if (!run || run.state !== 'waiting') throw new Error('That run is not waiting.');
  updateRun(name, (r) => { r.state = 'failed'; r.detail = 'Cancelled'; });
  fs.rmSync(queueFile(name), { force: true });
}

/** Prepares a Colab run: the notebook to open in Colab. The run waits until its results file is added. */
export function startColabRun(model: ModelId, epochs: number, datasetIds: string[], opts: Options = {}): { run: Run; notebook: string } {
  const imgsz = opts.imgsz ?? DEFAULT_IMAGE_SIZE;
  const pipelineId = opts.pipelineId ?? DEFAULT_PIPELINE;
  const pipeline = withRepeat(getPipeline(pipelineId), opts.repeat);
  const name = runName(model, epochs, takenNames(), imgsz, pipelineId);
  const text = notebookFor(model, epochs, datasetIds, 'colab', name, imgsz, pipeline, opts.urls);
  const run: Run = { name, model, epochs, imgsz, recipe: pipelineId, ...(opts.repeat ? { repeat: opts.repeat } : {}), platform: 'colab', datasets: datasetIds, startedAt: Date.now(), state: 'running', detail: null, fetched: false };
  saveRuns([run, ...readRuns()]);
  return { run, notebook: text };
}

/** Stops waiting for a Colab run's results (Colab itself is stopped in Colab). */
export function cancelColabRun(name: string) {
  const run = readRuns().find((r) => r.name === name);
  if (!run || platformOf(run) !== 'colab') throw new Error('No Colab run with that name.');
  if (run.fetched) throw new Error('This run already has its results.');
  updateRun(name, (r) => { r.state = 'failed'; r.detail = 'Cancelled'; });
}

/** Saves the results zip that the notebook downloads at the end of a Colab run. Returns the run name. */
export function addResultsZip(zip: Uint8Array): string {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(zip);
  } catch {
    throw new Error('This file is not a zip file. Add the <run name>_results.zip that Colab downloaded.');
  }
  const name = runInResultsZip(files);
  let written = 0;
  for (const [fileName, data] of Object.entries(files)) {
    for (const t of outputTarget(name, fileName)) { writeAtomic(t, Buffer.from(data)); written++; }
  }
  if (!written) throw new Error('The zip has no result files.');
  updateRun(name, (r) => { r.state = 'complete'; r.fetched = true; r.detail = null; });
  return name;
}

const fetching = globalThis as unknown as { __labFetch?: Promise<void> | null };

/** Where each output file of a run goes; other files are ignored. */
export function outputTarget(runName: string, fileName: string): string[] {
  const base = path.posix.basename(fileName);
  const modelDir = path.join(PATHS.models, runName);
  if (fileName === `${runName}.json`) return [path.join(PATHS.experiments, `${runName}.json`), path.join(modelDir, base)];
  if (fileName === 'label_check/label_check.csv') return [PATHS.labelCheck, path.join(modelDir, 'label_check.csv')];
  if ([`${runName}.tflite`, `${runName}_best.pt`, `${runName}_test_set.txt`].includes(fileName)) return [path.join(modelDir, base)];
  return [];
}

async function fetchResults(run: Run) {
  const cfg = kaggleConfig()!;
  const files = await listOutput(cfg);
  if (!files.some((f) => f.fileName === `${run.name}.json`)) {
    throw new Error('The run finished but its results file is missing. Open the run on Kaggle to see what happened.');
  }
  for (const f of files) {
    const targets = outputTarget(run.name, f.fileName);
    if (!targets.length) continue;
    const data = await downloadOutput(f.url);
    for (const t of targets) writeAtomic(t, data);
  }
}

/** Asks Kaggle about the latest Kaggle run, downloads its results when it has finished, then starts the next waiting run. */
export async function refreshRuns(): Promise<Run[]> {
  const cfg = kaggleConfig();
  const runs = readRuns();
  const current = runs.find((r) => platformOf(r) === 'kaggle' && isRunning(r));
  if (cfg && current) {
    if (current.state !== 'complete') {
      const { state, detail } = await runStatus(cfg, current.startedAt);
      current.state = state;
      current.detail = detail;
      saveRuns(runs);
    }
    if (current.state === 'complete' && !current.fetched) {
      fetching.__labFetch ??= fetchResults(current)
        .then(() => updateRun(current.name, (r) => { r.fetched = true; r.detail = null; }))
        // Marked failed so a new run can start; the run's files stay on Kaggle.
        .catch((e) => updateRun(current.name, (r) => { r.state = 'failed'; r.detail = e instanceof Error ? e.message : String(e); }))
        .finally(() => { fetching.__labFetch = null; });
      await fetching.__labFetch;
    }
  }
  if (cfg) await startNextWaiting();
  return readRuns();
}
