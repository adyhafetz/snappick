import { describe, expect, it } from 'vitest';
import { chartRuns, defaultSlots, MAX_SERIES, ticks, toggleSlot } from './charts';
import { parseExperiment, type TestPhotos } from './experiments';

const row = (name: string, testPhotos: TestPhotos | null, extra: Record<string, unknown> = {}) => ({
  ...parseExperiment(`${name}.json`, JSON.stringify({ format: 2, experiment: name, map50: 0.7, datasets: [], map50_by_dataset: { a: 0.6 }, ...extra })),
  testPhotos,
});

describe('graph data', () => {
  it('draws only runs tested on the allowed photos, and skips broken files', () => {
    const rows = [row('x', 'same', { phone: { ms_best: 40 } }), row('y', 'public-same'), row('z', 'other'), { ...parseExperiment('bad.json', '{'), testPhotos: null }];
    expect(chartRuns(rows).map((r) => r.name)).toEqual(['x']);
    expect(chartRuns(rows)[0]).toMatchObject({ overall: 0.7, ms: 40, byDataset: { a: 0.6 }, perClass: {} });
    expect(chartRuns(rows, ['same', 'public-same']).map((r) => r.name)).toEqual(['x', 'y']);
    expect(chartRuns(rows, ['same', 'public-same'])[1].ms).toBeNull();
  });
});

describe('graph colours', () => {
  it('shows the first runs by default, one colour each', () => {
    expect(defaultSlots(['a', 'b', 'c', 'd', 'e'])).toEqual({ a: 0, b: 1, c: 2, d: 3 });
    expect(Object.keys(defaultSlots(['a', 'b', 'c', 'd', 'e']))).toHaveLength(MAX_SERIES);
  });
  it('keeps the colour of the others when a run is hidden, and refuses a fifth', () => {
    const four = defaultSlots(['a', 'b', 'c', 'd']);
    expect(toggleSlot(four, 'e')).toEqual(four);
    const three = toggleSlot(four, 'b');
    expect(three).toEqual({ a: 0, c: 2, d: 3 });
    expect(toggleSlot(three, 'e')).toEqual({ a: 0, c: 2, d: 3, e: 1 });
  });
});

describe('axis ticks', () => {
  it('encloses the values in whole steps', () => {
    expect(ticks([75.5, 78.5], 1)).toEqual([75, 76, 77, 78, 79]);
    expect(ticks([42, 182], 50)).toEqual([0, 50, 100, 150, 200]);
    expect(ticks([5, 5], 5)).toEqual([5, 10]);
    expect(ticks([], 1)).toEqual([]);
  });
});
