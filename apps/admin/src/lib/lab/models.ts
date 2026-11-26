/**
 * The detector is final: YOLO26 Small (Ultralytics, exported to the TFLite layout the app reads: input [1, 3, 384, 384],
 * output [1, 10, 3024], the default raw head so the app's decoder and NMS stay as they are). It won the four-model study
 * (YOLO11 and YOLO26, Nano and Small, same photos and settings). Older results of other models are still shown on Compare.
 */
export const DEFAULT_MODEL = 'yolo26s';
