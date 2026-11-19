import type { DatasetEntry } from './datasets';
import { BUILTIN_PIPELINES, DEFAULT_PIPELINE, type Pipeline } from './pipeline';
import type { Relabels } from './relabels';

export interface RunSettings {
  experiment: string;
  model: string;
  epochs: number;
  /** Picture size the model trains and runs at; the app's is 384. */
  imgsz?: number;
  /** Preprocessing and augmentation pipeline (augmentation values and how often each dataset's photos are shown); default 'standard'. */
  pipeline?: Pipeline;
  datasets: DatasetEntry[];
  relabels: Record<string, Relabels>;
}

const MARKER = '# LAB-CONFIG';

/** Python source for the notebook's settings cell. JSON goes in raw triple-quoted strings (JSON escapes every ")
 * so it cannot end the string early. */
export function configCell(s: RunSettings): string {
  const rel = Object.fromEntries(s.datasets.map((d) => [d.id, s.relabels[d.id] ?? { format: 1, photos: {}, boxes: {} }]));
  const json = (v: unknown) => {
    const text = JSON.stringify(v);
    if (text.includes('"""')) throw new Error('Settings contain three double quotes in a row.');
    return text;
  };
  const pipeline = s.pipeline ?? BUILTIN_PIPELINES.find((p) => p.id === DEFAULT_PIPELINE)!;
  if (!/^[a-z0-9][a-z0-9.-]{0,80}$/.test(s.experiment)) throw new Error('Run names use lowercase letters, digits, dots and dashes.');
  return [
    `${MARKER}: written by the Dataset Lab for this run.`,
    'import json',
    'from pathlib import Path',
    '',
    `EXPERIMENT = ${JSON.stringify(s.experiment)}`,
    `ARCHITECTURE = ${JSON.stringify(s.model)}`,
    `EPOCHS = ${Math.trunc(s.epochs)}`,
    `PATIENCE = 20`,
    `IMGSZ = ${Math.trunc(s.imgsz ?? 384)}`,
    `RECIPE = ${JSON.stringify(pipeline.id)}  # the pipeline id`,
    `AUGMENT = json.loads(r"""${json(pipeline.augment)}""")`,
    `REPEAT = json.loads(r"""${json(Object.fromEntries(Object.entries(pipeline.repeat).filter(([id]) => s.datasets.some((d) => d.id === id))))}""")`,
    'BATCH = 16',
    'SEED = 42',
    '',
    "CLASSES = ['plastic', 'glass', 'metal', 'paper', 'food_waste', 'general_waste']",
    `DATASETS = json.loads(r"""${json(s.datasets)}""")`,
    `RELABELS = json.loads(r"""${json(rel)}""")`,
    '',
    'WORK = Path("/tmp/snappick")',
    '# Kaggle keeps /kaggle/working in the Output tab; on Colab the last step downloads the results as one zip file.',
    'OUT = Path("/kaggle/working") if Path("/kaggle/working").exists() else Path("/content/snappick_results")',
    'OUT.mkdir(parents=True, exist_ok=True)',
  ].join('\n');
}

interface Notebook { cells: { cell_type: string; source: string[] | string }[]; metadata?: Record<string, unknown> }

export type Platform = 'kaggle' | 'colab';

/** The baseline notebook with its settings cell replaced. For Colab it also asks for a T4 GPU runtime when opened. */
export function buildRunNotebook(templateText: string, s: RunSettings, platform: Platform = 'kaggle'): string {
  const nb = JSON.parse(templateText) as Notebook;
  if (platform === 'colab') nb.metadata = { ...nb.metadata, accelerator: 'GPU', colab: { gpuType: 'T4', provenance: [] } };
  const cell = nb.cells.find((c) => c.cell_type === 'code' && [c.source].flat().join('').includes(MARKER));
  if (!cell) throw new Error('The baseline notebook has no settings cell (# LAB-CONFIG).');
  const text = configCell(s);
  cell.source = text.split('\n').map((l, i, a) => (i < a.length - 1 ? l + '\n' : l));
  return JSON.stringify(nb);
}
