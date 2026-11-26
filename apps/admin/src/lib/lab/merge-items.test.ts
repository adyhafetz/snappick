import { describe, expect, it } from 'vitest';
import { mergeServerItems } from './merge-items';
import type { PhotoItem } from './own-photos';

const a: PhotoItem = { cls: 'plastic', box: [0.1, 0.1, 0.4, 0.4] };
const b: PhotoItem = { cls: 'glass', box: [0.5, 0.5, 0.9, 0.9], det: 'd2' };
const c: PhotoItem = { cls: 'paper', box: [0.2, 0.6, 0.4, 0.9] };

describe('boxes on screen after the saved photo changes', () => {
  it('shows an item that was put back, so Approve cannot drop it again', () => {
    expect(mergeServerItems([a], [a], [a, b])).toEqual([a, b]);
  });

  it('keeps unsaved edits and adds what the server added', () => {
    expect(mergeServerItems([a, c], [a], [a, b])).toEqual([a, c, b]);
    expect(mergeServerItems([], [a], [a, b])).toEqual([b]);
  });

  it('does not duplicate boxes after saving what is on screen', () => {
    expect(mergeServerItems([a, c], [a], [a, c])).toEqual([a, c]);
  });
});
