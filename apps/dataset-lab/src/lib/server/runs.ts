import fs from 'node:fs';
import path from 'node:path';
import { unzipSync } from 'fflate';
import { DEFAULT_IMAGE_SIZE, runName, type ModelId } from '../models';
import { DEFAULT_PIPELINE, type Pipeline } from '../pipeline';
import { buildRunNotebook, type Platform } from '../notebook';
import { runInResultsZip } from '../results-zip';
import { datasets, PATHS, readRelabels, writeAtomic } from './data';
import { getPipeline } from './pipelines';
import { downloadOutput, kaggleConfig, listOutput, pushNotebook, runStatus, type RunState } from './kaggle';

/** One training run started from the lab (kept in ml/data/lab-runs.json, on this computer only). */
export interface Run {
  name: string;
  model: ModelId;
  epochs: number;
  /** Picture size it trains at; missing on older runs (384). */
  imgsz?: number;
  /** Id of the preprocessing and augmentation pipeline it used (kept under the name recipe); missing on older runs (standard). */
  recipe?: string;
  /** Where it trains; missing on runs from before Colab was added (those ran on Kaggle). */
  platform?: Platform;
  datasets: string[];
  startedAt: number;
  /** A Colab run stays "running" until you add its results file. */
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

export const isActive = (r: Run) => r.state === 'queued' || r.state === 'running' || r.state === 'unknown' || (r.state === 'complete' && !r.fetched);

function settingsFor(model: ModelId, epochs: number, datasetIds: string[], experiment: string, imgsz: number, pipeline: Pipeline) {
  const all = datasets();
  const chosen = datasetIds.map((id) => {
    const ds = all.find((d) => d.id === id);
    if (!ds) throw new Error(`Unknown dataset: ${id}`);
    return ds;
  });
  if (!chosen.length) throw new Error('Pick at least one dataset.');
  return { experiment, model, epochs, imgsz, pipeline, datasets: chosen, relabels: Object.fromEntries(chosen.map((d) => [d.id, readRelabels(d.id)])) };
}

function takenNames(): string[] {
  const files = fs.existsSync(PATHS.experiments) ? fs.readdirSync(PATHS.experiments).map((f) => f.replace(/\.json$/, '')) : [];
  return [...files, ...readRuns().map((r) => r.name)];
}

function notebookFor(model: ModelId, epochs: number, datasetIds: string[], platform: Platform, imgsz: number, pipelineId: string) {
  const pipeline = getPipeline(pipelineId);
  const name = runName(model, epochs, takenNames(), imgsz, pipeline.id);
  return { name, text: buildRunNotebook(fs.readFileSync(PATHS.notebook, 'utf8'), settingsFor(model, epochs, datasetIds, name, imgsz, pipeline), platform) };
}

/** Starts a run on Kaggle (one at a time: Kaggle runs one version of the notebook at once). */
export async function startRun(model: ModelId, epochs: number, datasetIds: string[], imgsz: number = DEFAULT_IMAGE_SIZE, pipelineId: string = DEFAULT_PIPELINE): Promise<Run> {
  const cfg = kaggleConfig();
  if (!cfg) throw new Error('Kaggle is not set up for the lab yet (see the Train page).');
  const runs = readRuns();
  if (runs.some((r) => platformOf(r) === 'kaggle' && isActive(r))) throw new Error('A Kaggle run is still going. Wait for it to finish first.');
  const { name, text } = notebookFor(model, epochs, datasetIds, 'kaggle', imgsz, pipelineId);
  const kaggleSources = datasets()
    .filter((d) => datasetIds.includes(d.id) && d.source.type === 'kaggle')
    .map((d) => (d.source as { dataset: string }).dataset);
  await pushNotebook(cfg, text, kaggleSources);
  const run: Run = { name, model, epochs, imgsz, recipe: pipelineId, platform: 'kaggle', datasets: datasetIds, startedAt: Date.now(), state: 'queued', detail: null, fetched: false };
  saveRuns([run, ...runs]);
  return run;
}

/** Prepares a Colab run: the notebook to open in Colab. The run waits until its results file is added. */
export function startColabRun(model: ModelId, epochs: number, datasetIds: string[], imgsz: number = DEFAULT_IMAGE_SIZE, pipelineId: string = DEFAULT_PIPELINE): { run: Run; notebook: string } {
  const { name, text } = notebookFor(model, epochs, datasetIds, 'colab', imgsz, pipelineId);
  const run: Run = { name, model, epochs, imgsz, recipe: pipelineId, platform: 'colab', datasets: datasetIds, startedAt: Date.now(), state: 'running', detail: null, fetched: false };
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

/** Asks Kaggle about the latest Kaggle run and downloads its results when it has finished. */
export async function refreshRuns(): Promise<Run[]> {
  const cfg = kaggleConfig();
  const runs = readRuns();
  const current = runs.find((r) => platformOf(r) === 'kaggle');
  if (!cfg || !current || !isActive(current)) return runs;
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
  return readRuns();
}
