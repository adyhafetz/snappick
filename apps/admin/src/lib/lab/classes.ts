/** The labels of the detector, in the fixed order the model and the app use (docs/ml/DATASETS.md). */
export const CLASSES = ['plastic', 'glass', 'metal', 'paper', 'food_waste', 'general_waste'] as const;
export type WasteClass = (typeof CLASSES)[number];

export function isWasteClass(value: unknown): value is WasteClass {
  return typeof value === 'string' && (CLASSES as readonly string[]).includes(value);
}

/** The labels as people read them (the ids above are for files and the model). */
export const CLASS_NAMES: Record<string, string> = {
  plastic: 'Plastic',
  glass: 'Glass',
  metal: 'Metal',
  paper: 'Paper & cardboard',
  food_waste: 'Food waste',
  general_waste: 'General waste',
};

/** Colour of each class on every photo, so boxes read the same everywhere. */
export const CLASS_COLORS: Record<WasteClass, string> = {
  plastic: '#a855f7',
  glass: '#06b6d4',
  metal: '#94a3b8',
  paper: '#eab308',
  food_waste: '#22c55e',
  general_waste: '#b45309',
};
