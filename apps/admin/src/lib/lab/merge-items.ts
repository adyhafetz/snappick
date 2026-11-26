import type { PhotoItem } from './own-photos';

const key = (i: PhotoItem) => JSON.stringify([i.cls, i.box, i.det ?? null]);

/**
 * The boxes on screen after the saved photo changed underneath them (an item put back, an AI suggestion taken as the label).
 * Without unsaved edits the screen shows what is saved. With unsaved edits they are kept: boxes the server added are
 * appended and boxes the server dropped are removed.
 */
export function mergeServerItems(onScreen: PhotoItem[], before: PhotoItem[], after: PhotoItem[]): PhotoItem[] {
  const had = new Set(before.map(key));
  const has = new Set(after.map(key));
  const shown = new Set(onScreen.map(key));
  const untouched = onScreen.length === before.length && onScreen.every((i, n) => key(i) === key(before[n]));
  if (untouched) return after.map((i) => ({ ...i }));
  return [
    ...onScreen.filter((i) => !had.has(key(i)) || has.has(key(i))),
    ...after.filter((i) => !had.has(key(i)) && !shown.has(key(i))).map((i) => ({ ...i })),
  ];
}
