import fs from 'node:fs';
import sharp from 'sharp';
import type { DatasetEntry } from '../datasets';
import { cocoIndex } from './data';

/** A photo stored sideways compared with its labels, turned the way datasets.json says (like the notebook does), so
 * the boxes line up; null when the photo needs no turning. */
export async function turnedToLabels(ds: DatasetEntry, ref: string, file: string): Promise<Buffer | null> {
  if (ds.labels !== 'coco' || !ds.sidewaysPhotos) return null;
  const image = cocoIndex(ds)?.get(ref)?.image;
  if (!image) return null;
  const meta = await sharp(file).metadata();
  const swapped = (meta.orientation ?? 1) >= 5;
  const [w, h] = swapped ? [meta.height, meta.width] : [meta.width, meta.height];
  if (w === image.width && h === image.height) return null;
  if (w !== image.height || h !== image.width) return null;
  const upright = swapped ? await sharp(file).rotate().toBuffer() : fs.readFileSync(file);
  return sharp(upright).rotate(ds.sidewaysPhotos === 'turn-clockwise' ? 90 : -90).jpeg({ quality: 90 }).toBuffer();
}
