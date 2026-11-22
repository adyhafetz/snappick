import fs from 'node:fs';
import path from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import { zipSync } from 'fflate';
import type { DatasetEntry } from '../datasets';
import { packName } from '../own-photos';
import { datasetDir } from './data';
import { OWN_ID, readOwn } from './local-photos';

/** The private storage bucket that carries photos made here (your own, from the app) to a training run. Admins only (migration 20261122000100). */
export const BUCKET = 'training-data';
/** Supabase's free plan accepts files up to 50 MB. */
const MAX_BYTES = 48 * 1024 * 1024;
/** Long enough for the last run of a comparison group to start hours later. */
const LINK_SECONDS = 24 * 3600;
const KEEP = 2;

/** The labelled photos of a dataset made on this computer, as one zip (images/ and labels/). */
export function packDataset(ds: DatasetEntry): { zip: Uint8Array; photos: number } {
  const dir = datasetDir(ds);
  const files: Record<string, Uint8Array> = {};
  let photos = 0;
  // Your own photos go under group-first names, so the run keeps shots of one item on one side of the test split.
  const groups = ds.id === OWN_ID ? new Map(readOwn().map((p) => [p.stem, p.group])) : null;
  const images = path.join(dir, 'images');
  if (fs.existsSync(images)) {
    for (const f of fs.readdirSync(images).filter((n) => /\.(jpe?g|png|webp)$/i.test(n)).sort()) {
      const label = path.join(dir, 'labels', f.replace(/\.[^.]+$/, '.txt'));
      if (!fs.existsSync(label) || !fs.readFileSync(label, 'utf8').trim()) continue;
      const stem = f.replace(/\.[^.]+$/, '');
      const name = groups ? packName(groups.get(stem) ?? 0, stem) : stem;
      files[`images/${name}${f.slice(stem.length)}`] = new Uint8Array(fs.readFileSync(path.join(images, f)));
      files[`labels/${name}.txt`] = new Uint8Array(fs.readFileSync(label));
      photos += 1;
    }
  }
  if (!photos) throw new Error(`${ds.name} has no labelled photos yet.`);
  // JPEG photos do not shrink in a zip, so store them as they are (level 0): fast, and the size is predictable.
  return { zip: zipSync(files, { level: 0 }), photos };
}

/** Uploads the zip of each dataset and returns a private download link for it, keyed by dataset id. */
export async function uploadLinks(supabase: SupabaseClient, sets: DatasetEntry[]): Promise<Record<string, string>> {
  const urls: Record<string, string> = {};
  for (const ds of sets) {
    const { zip, photos } = packDataset(ds);
    if (zip.byteLength > MAX_BYTES) {
      throw new Error(`${ds.name}: ${photos} photos make ${(zip.byteLength / 1048576).toFixed(0)} MB, more than the 48 MB the storage accepts. Use fewer photos.`);
    }
    const file = `${ds.id}/${Date.now()}.zip`;
    const up = await supabase.storage.from(BUCKET).upload(file, zip, { contentType: 'application/zip', upsert: false });
    if (up.error) throw new Error(`Could not upload ${ds.name} for the run: ${up.error.message}`);
    const signed = await supabase.storage.from(BUCKET).createSignedUrl(file, LINK_SECONDS);
    if (signed.error || !signed.data?.signedUrl) throw new Error(`Could not make a download link for ${ds.name}: ${signed.error?.message ?? 'no link'}`);
    urls[ds.id] = signed.data.signedUrl;
    // Keep the last few uploads of this dataset and remove the older ones.
    const list = await supabase.storage.from(BUCKET).list(ds.id, { sortBy: { column: 'name', order: 'desc' } });
    const old = (list.data ?? []).slice(KEEP).map((o) => `${ds.id}/${o.name}`);
    if (old.length) await supabase.storage.from(BUCKET).remove(old);
  }
  return urls;
}
