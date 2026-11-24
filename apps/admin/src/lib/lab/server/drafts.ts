import fs from 'node:fs';
import path from 'node:path';
import { parseDrafts } from '../drafts';
import type { Draft } from '../review';
import { PATHS } from './data';

/** Drafts made by an AI reviewer: ml/data/review-suggestions/<dataset id>.json = { format: 1, items: { <draft key>: {...} } }. */
export const draftsFile = (datasetId: string) => path.join(PATHS.data, 'review-suggestions', `${datasetId}.json`);

export function readDrafts(datasetId: string): Record<string, Draft> {
  const file = draftsFile(datasetId);
  return fs.existsSync(file) ? parseDrafts(fs.readFileSync(file, 'utf8')) : {};
}
