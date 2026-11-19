import { parseExperiment } from './experiments';

const RUN_NAME = /^[a-z0-9][a-z0-9.-]{0,80}$/;

/**
 * Finds the run in a results zip from Colab (the notebook's last step): exactly one `<run name>.json` at the top
 * that is a results file from the current notebook. Returns the run name; the caller keeps only the run's known files.
 */
export function runInResultsZip(files: Record<string, Uint8Array>): string {
  const candidates = Object.keys(files).filter((f) => !f.includes('/') && f.endsWith('.json') && RUN_NAME.test(f.slice(0, -5)));
  if (candidates.length !== 1) {
    throw new Error('This is not a results file from the notebook: expected one <run name>.json inside the zip.');
  }
  const file = candidates[0];
  const row = parseExperiment(file, new TextDecoder().decode(files[file]));
  if (row.error) throw new Error(`${file}: ${row.error}`);
  return file.slice(0, -5);
}
