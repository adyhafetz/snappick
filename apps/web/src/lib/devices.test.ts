import { describe, expect, it } from 'vitest';
import { deviceLabel } from './devices';

describe('deviceLabel', () => {
  it('names a known model code and keeps the code', () => {
    expect(deviceLabel('M2101K7AG')).toBe('Redmi Note 10 (M2101K7AG)');
    expect(deviceLabel(' sm-a546e ')).toContain('Galaxy A54');
  });
  it('keeps an unknown or typed value', () => {
    expect(deviceLabel('My own phone')).toBe('My own phone');
    expect(deviceLabel('constructor')).toBe('constructor');
    expect(deviceLabel('')).toBe('');
  });
  it('never exceeds the form limit', () => {
    expect(deviceLabel('x'.repeat(200))).toHaveLength(60);
  });
});
