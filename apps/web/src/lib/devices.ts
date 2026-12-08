import names from './device-names.json';

/**
 * What to show in the form's "Device model" box for the model code the app sends: "Redmi Note 10 (M2101K7AG)".
 * An unknown code is kept as it is. The names come from Google Play's supported device list
 * (scripts/update-device-names.mjs); nothing is looked up online. Server only: the list is large.
 */
export function deviceLabel(code: string, max = 60): string {
  const model = code.trim().slice(0, max);
  const table = names as Record<string, string>;
  const key = model.toLowerCase();
  if (!Object.hasOwn(table, key)) return model;
  const label = `${table[key]} (${model})`;
  return label.length <= max ? label : table[key].slice(0, max);
}
