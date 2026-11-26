import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CLASSES } from '../classes';
import { parseExperiment, type ExperimentResult } from '../experiments';
import { insideRoot, PATHS } from './data';

const RUN = /^[a-z0-9][a-z0-9.-]{0,80}$/;

/** The files of a finished run: its results and its TFLite model on this computer. */
export function runFiles(run: string): { result: ExperimentResult; tflite: string } {
  if (!RUN.test(run)) throw new Error('Bad run name.');
  const file = path.join(PATHS.experiments, `${run}.json`);
  if (!fs.existsSync(file)) throw new Error(`No results for ${run}.`);
  const parsed = parseExperiment(`${run}.json`, fs.readFileSync(file, 'utf8'));
  if (!parsed.result) throw new Error(`${run}: ${parsed.error}`);
  const tflite = insideRoot(PATHS.models, path.join(run, `${run}.tflite`));
  if (!tflite || !fs.existsSync(tflite)) throw new Error(`The model file of ${run} is not on this computer.`);
  return { result: parsed.result, tflite };
}

export const hasModelFile = (run: string): boolean => {
  const tflite = insideRoot(PATHS.models, path.join(run, `${run}.tflite`));
  return !!tflite && fs.existsSync(tflite);
};

/**
 * Sends a finished run to Release as a candidate: uploads its model to the models bucket and records it as the next version
 * (v1, v2, ...) with its scores. It does not go live: Release asks for that separately. Done here, with the admin's session,
 * so no Supabase keys ever travel to a training notebook.
 */
export async function registerCandidate(supabase: SupabaseClient, run: string): Promise<{ version: string; sizeBytes: number }> {
  const { result, tflite } = runFiles(run);
  if (!result.tflite.matches_app_contract) throw new Error(`${run} does not match what the app reads (tensor shapes), so it cannot be used.`);
  const bytes = fs.readFileSync(tflite);
  if (String.fromCharCode(...bytes.subarray(4, 8)) !== 'TFL3') throw new Error('The model file is not a TensorFlow Lite model.');
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');

  const existing = await supabase.from('model_versions').select('version, sha256');
  if (existing.error) throw new Error(existing.error.message);
  const taken = (existing.data ?? []) as { version: string; sha256: string | null }[];
  const same = taken.find((m) => m.sha256 === sha256);
  if (same) throw new Error(`This exact model is already registered as ${same.version.toUpperCase()}.`);
  const next = taken.reduce((n, m) => (/^v\d+$/.test(m.version) ? Math.max(n, Number(m.version.slice(1)) + 1) : n), 1);
  const version = `v${next}`;
  const file = `waste_detector_${version}.tflite`;
  const storagePath = `${version}/${file}`;

  const up = await supabase.storage.from('models').upload(storagePath, bytes, { contentType: 'application/octet-stream', upsert: false });
  if (up.error) throw new Error(`Could not upload the model: ${up.error.message}`);

  const manifest = {
    version,
    file,
    labels: [...CLASSES],
    architecture: result.architecture,
    input: { width: result.imgsz, height: result.imgsz, resize: 'centre_crop' },
    accuracy_map50: result.map50,
    accuracy_map50_95: result.map50_95,
    per_class_map50: result.per_class_map50,
    map50_by_source: result.map50_by_dataset,
    per_class_map50_by_source: result.per_class_map50_by_dataset,
    test_photos_by_source: result.test_photos,
    train_photos_by_source: result.train_photos,
    test_set_fingerprint: result.test_set_fingerprint,
    label_check_flags: result.label_check_flags,
    datasets: result.datasets.map((d) => d.name),
    run: result.experiment,
    epochs: result.epochs_run,
    max_epochs: result.epochs_max,
    training_hours: result.training_hours,
    sha256,
    size_bytes: bytes.byteLength,
    trained_at: result.trained_at,
  };
  // insert, not upsert: if the version was taken meanwhile this fails instead of replacing it.
  const insert = await supabase.from('model_versions').insert(
    { version, role: 'candidate', status: 'approved', sha256, size_bytes: bytes.byteLength, storage_path: storagePath, rollout_percent: 0, min_app_version: '1.0.0', manifest },
  );
  if (insert.error) {
    await supabase.storage.from('models').remove([storagePath]);
    throw new Error(insert.error.message);
  }
  return { version, sizeBytes: bytes.byteLength };
}
