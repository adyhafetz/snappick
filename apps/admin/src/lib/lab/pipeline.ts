/**
 * Preprocessing and augmentation pipelines (like Roboflow's): a named set of choices that a training run uses.
 *
 * - Preprocessing is the same for every photo and must also happen on the phone, so only steps the app already does
 *   are offered (auto-orient, centre square, resize to the model input). They are shown, not editable.
 * - Augmentation is training only. Each choice is one Ultralytics training argument (names, defaults and ranges are
 *   from its train docs); 0 means off. Ultralytics applies them on the fly with a random strength every epoch.
 * - "repeat" shows a dataset's training photos several times per epoch (the notebook adds copies; test photos never).
 *
 * Saved pipelines are files in ml/pipelines (committed to Git); the two built-in ones live here.
 */

export interface AugParam { key: string; label: string; min: number; max: number; step: number; default: number; integer?: boolean }
export interface AugDef {
  id: string;
  title: string;
  about: string;
  /** The first parameter decides whether the augmentation is on (above 0) or off. */
  params: AugParam[];
}

/** The augmentations offered. Ranges are the documented ones, trimmed to sensible limits for waste photos. */
export const AUGMENTATIONS: AugDef[] = [
  { id: 'flip', title: 'Mirror', about: 'Mirrors the photo left to right.', params: [{ key: 'fliplr', label: 'How often', min: 0, max: 1, step: 0.05, default: 0.5 }] },
  { id: 'flipud', title: 'Turn upside down', about: 'Flips the photo top to bottom.', params: [{ key: 'flipud', label: 'How often', min: 0, max: 1, step: 0.05, default: 0 }] },
  {
    id: 'colour', title: 'Colour and light', about: 'Shifts colours and brightness.',
    params: [
      { key: 'hsv_h', label: 'Colour shift', min: 0, max: 0.5, step: 0.005, default: 0.015 },
      { key: 'hsv_s', label: 'Colour strength', min: 0, max: 1, step: 0.05, default: 0.7 },
      { key: 'hsv_v', label: 'Brightness', min: 0, max: 1, step: 0.05, default: 0.4 },
    ],
  },
  { id: 'rotate', title: 'Rotate', about: 'Turns the photo a little.', params: [{ key: 'degrees', label: 'Up to (degrees)', min: 0, max: 45, step: 1, default: 0 }] },
  { id: 'shear', title: 'Slant', about: 'Slants the photo sideways.', params: [{ key: 'shear', label: 'Up to (degrees)', min: 0, max: 20, step: 1, default: 0 }] },
  { id: 'perspective', title: 'Camera angle', about: 'Looks taken from a side angle. Keep small.', params: [{ key: 'perspective', label: 'Strength', min: 0, max: 0.001, step: 0.0001, default: 0 }] },
  { id: 'zoom', title: 'Zoom in and out', about: 'Items look closer or further.', params: [{ key: 'scale', label: 'Amount', min: 0, max: 0.9, step: 0.05, default: 0.5 }] },
  { id: 'shift', title: 'Move', about: 'Moves items off-centre.', params: [{ key: 'translate', label: 'Amount', min: 0, max: 0.5, step: 0.05, default: 0.1 }] },
  {
    id: 'mosaic', title: 'Four photos in one', about: 'Joins four photos into one.',
    params: [
      { key: 'mosaic', label: 'How often', min: 0, max: 1, step: 0.05, default: 1 },
      { key: 'close_mosaic', label: 'Off for the last rounds', min: 0, max: 30, step: 1, default: 10, integer: true },
    ],
  },
  { id: 'mixup', title: 'Blend two photos', about: 'Blends two photos.', params: [{ key: 'mixup', label: 'How often', min: 0, max: 1, step: 0.05, default: 0 }] },
];

export type Augment = Record<string, number>;

const PARAMS = new Map(AUGMENTATIONS.flatMap((a) => a.params.map((p) => [p.key, p] as const)));

/** The starting value of every setting above. */
export const DEFAULT_AUGMENT: Augment = Object.fromEntries([...PARAMS.values()].map((p) => [p.key, p.default]));

export interface Pipeline {
  format: 1;
  id: string;
  name: string;
  about: string;
  augment: Augment;
  /** {dataset id: n}: show that dataset's training photos n times per epoch. */
  repeat: Record<string, number>;
  /** Built-in pipelines cannot be changed or deleted. */
  builtin?: boolean;
}

export const MAX_REPEAT = 5;
export const DEFAULT_PIPELINE = 'standard';

export const BUILTIN_PIPELINES: Pipeline[] = [
  { format: 1, id: 'standard', name: 'Standard', about: 'Ultralytics default augmentation', augment: { ...DEFAULT_AUGMENT }, repeat: {}, builtin: true },
  {
    format: 1, id: 'real-scenes', name: 'Real-world angles', about: 'Rotate, tilt and zoom more; Malaysian Trash photos shown 3x',
    augment: { ...DEFAULT_AUGMENT, degrees: 15, perspective: 0.0005, shear: 3, scale: 0.6 }, repeat: { 'malaysian-trash': 3 }, builtin: true,
  },
  {
    format: 1, id: 'mixed-scenes', name: 'Mixed scenes', about: 'Standard; Malaysian Trash 2x and Household Waste 3x (the recipe behind the bundled model)',
    augment: { ...DEFAULT_AUGMENT }, repeat: { 'malaysian-trash': 2, 'household-waste': 3 }, builtin: true,
  },
  {
    format: 1, id: 'single-items', name: 'Single items', about: 'No four-in-one; turns a little. For photos of one item',
    augment: { ...DEFAULT_AUGMENT, mosaic: 0, degrees: 10, scale: 0.4 }, repeat: {}, builtin: true,
  },
  {
    format: 1, id: 'small-items', name: 'Small items', about: 'Zoom and move more so small items are seen at many sizes',
    augment: { ...DEFAULT_AUGMENT, scale: 0.8, translate: 0.2, mosaic: 1 }, repeat: {}, builtin: true,
  },
  {
    format: 1, id: 'lighting', name: 'Different lighting', about: 'Stronger colour and brightness changes',
    augment: { ...DEFAULT_AUGMENT, hsv_h: 0.03, hsv_s: 0.9, hsv_v: 0.6 }, repeat: {}, builtin: true,
  },
  {
    format: 1, id: 'light', name: 'Light', about: 'Mirror and small colour changes only',
    augment: { ...DEFAULT_AUGMENT, hsv_s: 0.4, hsv_v: 0.3, scale: 0.2, translate: 0.05, mosaic: 0 }, repeat: {}, builtin: true,
  },
  {
    format: 1, id: 'strong', name: 'Strong', about: 'Everything stronger, for long training',
    augment: { ...DEFAULT_AUGMENT, degrees: 20, shear: 4, perspective: 0.0006, scale: 0.7, mixup: 0.1 }, repeat: {}, builtin: true,
  },
];

/** Is this augmentation on (its first parameter above 0)? */
export const isOn = (def: AugDef, augment: Augment): boolean => (augment[def.params[0].key] ?? def.params[0].default) > 0;

/** Checks augmentation values: known arguments only, each a number inside its documented range. Returns the cleaned
 * values (every argument present; missing ones get Ultralytics' default). */
export function checkAugment(input: unknown): Augment {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) throw new Error('Augmentation settings must be an object.');
  const out: Augment = { ...DEFAULT_AUGMENT };
  for (const [key, value] of Object.entries(input)) {
    const p = PARAMS.get(key);
    if (!p) throw new Error(`Unknown augmentation setting: ${key}.`);
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`${key} must be a number.`);
    if (value < p.min - 1e-9 || value > p.max + 1e-9) throw new Error(`${key} must be between ${p.min} and ${p.max}.`);
    if (p.integer && !Number.isInteger(value)) throw new Error(`${key} must be a whole number.`);
    out[key] = value;
  }
  return out;
}

export function checkRepeat(input: unknown): Record<string, number> {
  if (input === undefined) return {};
  if (typeof input !== 'object' || input === null || Array.isArray(input)) throw new Error('Repeat settings must be an object.');
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(input)) {
    if (!/^[a-z0-9][a-z0-9-]{0,60}$/.test(id)) throw new Error(`Bad dataset id in repeat settings: ${id}.`);
    if (!Number.isInteger(n) || (n as number) < 1 || (n as number) > MAX_REPEAT) throw new Error(`Repeat for ${id} must be a whole number from 1 to ${MAX_REPEAT}.`);
    if ((n as number) > 1) out[id] = n as number;
  }
  return out;
}

/** The recipe with this run's own "shown N times per epoch" choices applied (1 means once, like most datasets). */
export function withRepeat(pipeline: Pipeline, repeat: Record<string, number> | undefined): Pipeline {
  if (!repeat) return pipeline;
  const next = { ...pipeline.repeat };
  for (const [id, n] of Object.entries(checkRepeat(repeat))) next[id] = n;
  // checkRepeat drops 1s, so look at the raw input to let a 1 switch a recipe's repeat off.
  for (const [id, n] of Object.entries(repeat)) if (n === 1) delete next[id];
  return { ...pipeline, repeat: next };
}

/** A pipeline id made from its name: lowercase letters, digits and dashes (it goes into run names and file names). */
export function slugify(name: string): string {
  return name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30).replace(/-+$/, '');
}

/** Reads a saved pipeline file; anything unexpected is an error that names the file. */
export function parsePipeline(text: string, where: string): Pipeline {
  let data: Partial<Pipeline>;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`${where} is not valid JSON.`);
  }
  if (data.format !== 1 || typeof data.id !== 'string' || typeof data.name !== 'string') throw new Error(`${where}: expected { "format": 1, "id", "name", ... }.`);
  if (!slugify(data.id) || slugify(data.id) !== data.id) throw new Error(`${where}: the id must be lowercase letters, digits and dashes.`);
  try {
    return { format: 1, id: data.id, name: data.name.slice(0, 60), about: typeof data.about === 'string' ? data.about.slice(0, 200) : '', augment: checkAugment(data.augment ?? {}), repeat: checkRepeat(data.repeat) };
  } catch (e) {
    throw new Error(`${where}: ${e instanceof Error ? e.message : e}`);
  }
}

export function serializePipeline(p: Pipeline): string {
  const { builtin: _builtin, ...rest } = p;
  void _builtin;
  return JSON.stringify(rest, null, 2) + '\n';
}

/** What a pipeline changes compared with Ultralytics' defaults, in words, for cards and captions. */
export function describeChanges(p: Pick<Pipeline, 'augment' | 'repeat'>): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(p.augment)) {
    if (Math.abs(value - (DEFAULT_AUGMENT[key] ?? NaN)) > 1e-9) parts.push(`${key} ${value}`);
  }
  for (const [id, n] of Object.entries(p.repeat)) parts.push(`${id} photos x${n}`);
  return parts.length ? parts.join(', ') : 'Ultralytics defaults';
}

/** The augmentation settings in a URL (?aug=<JSON>); Ultralytics' defaults when missing. Throws on bad values. */
export function augmentFromParams(params: URLSearchParams): Augment {
  const raw = params.get('aug');
  if (!raw) return DEFAULT_AUGMENT;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('The augmentation settings are not valid JSON.');
  }
  return checkAugment(parsed);
}
