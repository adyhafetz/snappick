import { DEFAULT_PIPELINE } from './pipeline';

/**
 * The models SnapPick trains and compares, on exactly the same data and settings: YOLOv8, YOLO11 and YOLO26, Nano and Small.
 * All are Ultralytics detection models that export to the TFLite layout the app reads (input [1, 3, 384, 384], output
 * [1, 10, 3024]); the notebook checks this after every export (YOLO26 is exported with the default raw head, not its
 * NMS-free head, so the app's decoder and NMS stay as they are). Sizes marked measured come from SnapPick's own exports;
 * the others are estimates (4 bytes per weight; the YOLO26 ones from the parameter counts Ultralytics lists, unchecked).
 */
export const MODELS = [
  { id: 'yolov8n', name: 'YOLOv8 Nano', sizeMb: 12.1, measured: true },
  { id: 'yolo11n', name: 'YOLO11 Nano', sizeMb: 10.1, measured: true },
  { id: 'yolov8s', name: 'YOLOv8 Small', sizeMb: 45, measured: false },
  { id: 'yolo11s', name: 'YOLO11 Small', sizeMb: 36.1, measured: true },
  { id: 'yolo26n', name: 'YOLO26 Nano', sizeMb: 9.6, measured: false },
  { id: 'yolo26s', name: 'YOLO26 Small', sizeMb: 38, measured: false },
] as const;
export type ModelId = (typeof MODELS)[number]['id'];
export const DEFAULT_MODEL: ModelId = 'yolo11s';

export const LENGTHS = [
  { epochs: 50, name: 'Quick' },
  { epochs: 100, name: 'Standard' },
  { epochs: 150, name: 'Long' },
] as const;
export const DEFAULT_LENGTH = 100;

/** Picture sizes the model can be trained and run at. The app reads the size from its model manifest, so 512 needs a manifest update when that model is bundled. */
export const IMAGE_SIZES = [384, 512] as const;
export const DEFAULT_IMAGE_SIZE = 384;
export function isImageSize(v: unknown): v is (typeof IMAGE_SIZES)[number] {
  return IMAGE_SIZES.some((s) => s === v);
}

export function isModelId(v: unknown): v is ModelId {
  return MODELS.some((m) => m.id === v);
}
export function isLength(v: unknown): v is (typeof LENGTHS)[number]['epochs'] {
  return LENGTHS.some((l) => l.epochs === v);
}

/** A run name like "yolo11s-100ep-3" ("yolo11s-100ep-512-1" for a 512 px run, "yolo11s-100ep-real-scenes-1" for a run with the real-scenes pipeline): model, length, size when it is not the default, and a number that is not used yet. */
export function runName(model: ModelId, epochs: number, taken: Iterable<string>, imgsz: number = DEFAULT_IMAGE_SIZE, pipeline: string = DEFAULT_PIPELINE): string {
  const used = new Set(taken);
  const size = (imgsz === DEFAULT_IMAGE_SIZE ? '' : `-${imgsz}`) + (pipeline === DEFAULT_PIPELINE ? '' : `-${pipeline}`);
  for (let n = 1; ; n++) {
    const name = `${model}-${epochs}ep${size}-${n}`;
    if (!used.has(name)) return name;
  }
}
