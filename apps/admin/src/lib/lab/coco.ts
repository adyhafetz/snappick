import type { DatasetEntry } from './datasets';
import type { Box } from './relabels';

export interface CocoImage { id: number; file_name: string; width: number; height: number }
export interface CocoAnnotation { id: number; image_id: number; category_id: number; bbox: [number, number, number, number] }
export interface Coco { images: CocoImage[]; annotations: CocoAnnotation[]; categories: { id: number; name: string }[] }

// Same rules as the notebook's box_in_frame.
const MIN_VISIBLE = 0.5;
const MIN_SIDE_PX = 4;
const MIN_SIZE_AT_INPUT = 12;
export const IMAGE_SIZE = 384;

export interface Frame { left: number; top: number; width: number; height: number }

/** The part of the photo used for training: the centre square (like the phone), or all of it. */
export function photoFrame(width: number, height: number, centreCrop: boolean): Frame {
  if (!centreCrop) return { left: 0, top: 0, width, height };
  const side = Math.min(width, height);
  return { left: (width - side) / 2, top: (height - side) / 2, width: side, height: side };
}

/** The part of a box inside the frame, in original pixels, or null when training drops it. */
export function boxInFrame(bbox: [number, number, number, number], f: Frame, imageSize = IMAGE_SIZE) {
  const [x, y, w, h] = bbox;
  if (w <= 0 || h <= 0) return null;
  const x1 = Math.max(x, f.left), y1 = Math.max(y, f.top);
  const x2 = Math.min(x + w, f.left + f.width), y2 = Math.min(y + h, f.top + f.height);
  if (x2 - x1 < MIN_SIDE_PX || y2 - y1 < MIN_SIDE_PX) return null;
  if (Math.max((x2 - x1) / f.width, (y2 - y1) / f.height) * imageSize < MIN_SIZE_AT_INPUT) return null;
  if ((x2 - x1) * (y2 - y1) < MIN_VISIBLE * w * h) return null;
  return { x1, y1, x2, y2 };
}

const norm = (b: { x1: number; y1: number; x2: number; y2: number }, w: number, h: number): Box =>
  ({ x1: b.x1 / w, y1: b.y1 / h, x2: b.x2 / w, y2: b.y2 / h });

export function frameBox(f: Frame, w: number, h: number): Box {
  return norm({ x1: f.left, y1: f.top, x2: f.left + f.width, y2: f.top + f.height }, w, h);
}

/** A box normalised to the training frame -> normalised to the whole photo. */
export interface CocoPhoto {
  dataset: string;
  /** The annotation file's folder (e.g. "train"); photo refs are "<split>/<image id>". */
  split: string;
  /** Folder of the photo files, relative to the dataset folder. */
  folder: string;
  image: CocoImage;
  frame: Frame;
  /** Every box training could use (mapped or needing a decision), normalised to the whole photo. */
  boxes: { ann: CocoAnnotation; name: string; box: Box }[];
  /** Photos showing a skipPhotosWith class are always left out. */
  alwaysSkipped: boolean;
}

export function cocoPhotos(ds: DatasetEntry, split: string, folder: string, coco: Coco): CocoPhoto[] {
  const names = new Map(coco.categories.map((c) => [c.id, c.name]));
  const skip = new Set(ds.skipPhotosWith ?? []);
  const byImage = new Map<number, CocoAnnotation[]>();
  for (const a of coco.annotations) byImage.set(a.image_id, [...(byImage.get(a.image_id) ?? []), a]);
  return coco.images.map((image) => {
    const anns = byImage.get(image.id) ?? [];
    const frame = photoFrame(image.width, image.height, ds.prepare === 'centre-crop');
    const boxes: CocoPhoto['boxes'] = [];
    for (const ann of anns) {
      const name = names.get(ann.category_id) ?? '';
      if (!ds.classMap?.[name] && !ds.ask?.[name]) continue;
      const inFrame = boxInFrame(ann.bbox, frame);
      if (inFrame) boxes.push({ ann, name, box: norm(inFrame, image.width, image.height) });
    }
    return {
      dataset: ds.id, split, folder, image, frame, boxes,
      alwaysSkipped: anns.some((a) => skip.has(names.get(a.category_id) ?? '')),
    };
  });
}

export const photoRef = (p: CocoPhoto) => `${p.split}/${p.image.id}`;
export const boxRef = (p: CocoPhoto, ann: CocoAnnotation) => `${p.split}/${ann.id}`;

