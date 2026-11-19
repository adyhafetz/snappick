import fs from 'node:fs';
import path from 'node:path';
import { BUILTIN_PIPELINES, checkAugment, checkRepeat, parsePipeline, serializePipeline, slugify, type Pipeline } from '../pipeline';
import { PATHS, writeAtomic } from './data';

const fileFor = (id: string) => path.join(PATHS.pipelines, `${id}.json`);

/** The built-in pipelines, then the saved ones (ml/pipelines/<id>.json) by name. A broken file is an error that names it. */
export function listPipelines(): Pipeline[] {
  const saved: Pipeline[] = [];
  if (fs.existsSync(PATHS.pipelines)) {
    for (const f of fs.readdirSync(PATHS.pipelines).filter((n) => n.endsWith('.json')).sort()) {
      saved.push(parsePipeline(fs.readFileSync(path.join(PATHS.pipelines, f), 'utf8'), `ml/pipelines/${f}`));
    }
  }
  return [...BUILTIN_PIPELINES, ...saved.sort((a, b) => a.name.localeCompare(b.name))];
}

export function getPipeline(id: string): Pipeline {
  const found = listPipelines().find((p) => p.id === id);
  if (!found) throw new Error(`Unknown pipeline: ${id}.`);
  return found;
}

/** Saves a pipeline under its name (the id is made from the name). A built-in name cannot be used. */
export function savePipeline(input: { name?: unknown; about?: unknown; augment?: unknown; repeat?: unknown }): Pipeline {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const id = slugify(name);
  if (!id) throw new Error('Give the pipeline a name (letters or digits).');
  if (BUILTIN_PIPELINES.some((p) => p.id === id)) throw new Error('That name is used by a built-in pipeline. Pick another name.');
  const pipeline: Pipeline = {
    format: 1, id, name: name.slice(0, 60), about: typeof input.about === 'string' ? input.about.slice(0, 200) : '',
    augment: checkAugment(input.augment ?? {}), repeat: checkRepeat(input.repeat),
  };
  writeAtomic(fileFor(id), serializePipeline(pipeline));
  return pipeline;
}

export function deletePipeline(id: string): void {
  if (BUILTIN_PIPELINES.some((p) => p.id === id)) throw new Error('Built-in pipelines cannot be deleted.');
  const file = fileFor(id);
  if (!/^[a-z0-9][a-z0-9-]{0,60}$/.test(id) || !fs.existsSync(file)) throw new Error('No saved pipeline with that name.');
  fs.rmSync(file);
}
