import { DEFAULT_MODEL } from './models';

/**
 * The locked training setup. A retrain is the setup of the four-model study (docs/ml/MODEL_SELECTION_STUDY.md) plus the
 * approved SnapPick photos (our own photos and photos shared by app users who agreed). Only the recipe can be chosen on the
 * Train page (the default is the study's "standard"); the rest changes only through code.
 */
export const FINAL_SETUP = {
  model: DEFAULT_MODEL,
  /** The study run that chose the model; its results file records how many photos each public dataset gave. */
  referenceRun: 'yolo26s-100ep-1',
  modelName: 'YOLO26 Small',
  epochs: 100,
  patience: 20,
  imgsz: 384,
  batch: 16,
  seed: 42,
  recipe: 'standard',
  /** The six public datasets, in the order of the study. Their test photos never change. */
  publicDatasets: ['garbage-classification-subset', 'malaysian-trash', 'real-world-waste', 'household-waste', 'mrs-waste', 'bower-waste'],
  /** The pool of our own and shared photos (ml/data/my-photos); only approved photos are used. */
  poolDataset: 'snappick-photos',
  /** Fingerprint of the test photos of the six public datasets alone, as in the study. */
  publicTestFingerprint: '135106ab241a52ad',
} as const;

export const RETRAIN_PREFIX = `${FINAL_SETUP.model}-retrain`;

/** "yolo26s-retrain-1", then the next free number. A recipe other than standard is added to the name ("...-2-light"). */
export function retrainName(taken: Iterable<string>, recipe: string = FINAL_SETUP.recipe): string {
  const used = [...taken];
  for (let n = 1; ; n++) {
    const base = `${RETRAIN_PREFIX}-${n}`;
    if (!used.some((name) => name === base || name.startsWith(`${base}-`))) return recipe === FINAL_SETUP.recipe ? base : `${base}-${recipe}`;
  }
}

/** Dataset ids of a retrain: the six public ones, plus the SnapPick photos once at least one is approved. */
export function retrainDatasets(approvedPhotos: number): string[] {
  return [...FINAL_SETUP.publicDatasets, ...(approvedPhotos > 0 ? [FINAL_SETUP.poolDataset] : [])];
}
