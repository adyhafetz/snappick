import { describe, expect, it } from 'vitest';
import { RECYCLERS } from './recyclers';

describe('recycler contacts', () => {
  it('has a secure source link and a Malaysian number for each', () => {
    expect(RECYCLERS.length).toBeGreaterThan(0);
    for (const r of RECYCLERS) {
      expect(r.url).toMatch(/^https:\/\//);
      expect(new URL(r.url).hostname.replace(/^www\./, '')).toBe(r.source);
      expect(r.tel).toMatch(/^\+60\d{7,10}$/);
      // The link dials the first number shown.
      expect('+6' + r.phone.split(' or ')[0].replace(/\D/g, '')).toBe(r.tel);
    }
  });
});
