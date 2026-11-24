import { cocoBase, yoloBase, type BaseBox } from '../labelcheck';
import { effectiveBoxes, type EditBox } from '../review';
import { cocoIndex, datasetById, readRelabels, yoloLabels } from './data';

/** The boxes of one dataset photo as training would use them now (saved decisions applied), or null when the photo is not here. */
export function photoEditBoxes(datasetId: string, photoRef: string): EditBox[] | null {
  const ds = datasetById(datasetId);
  if (!ds) return null;
  let base: BaseBox[];
  if (ds.labels === 'yolo') {
    const labels = yoloLabels(ds, photoRef);
    if (!labels) return null;
    base = yoloBase(ds, photoRef, labels);
  } else {
    const photo = cocoIndex(ds)?.get(photoRef);
    if (!photo) return null;
    base = cocoBase(ds, photo);
  }
  return effectiveBoxes(base, readRelabels(datasetId), photoRef);
}
