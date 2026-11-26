import { describe, expect, it } from 'vitest';
import { contactsFor, DISTRICT_CONTACTS } from './recyclers';

const DISTRICTS = [
  'bagan-datuk', 'batang-padang', 'hilir-perak', 'hulu-perak', 'kampar', 'kerian',
  'kinta', 'kuala-kangsar', 'larut-matang-dan-selama', 'manjung', 'muallim', 'perak-tengah',
];

describe('district contacts', () => {
  it('has exactly one entry for each of the 12 districts', () => {
    expect(DISTRICT_CONTACTS.map((c) => c.district)).toEqual(DISTRICTS);
  });

  it('gives every entry a link, and an address or a number', () => {
    for (const c of DISTRICT_CONTACTS) {
      expect(c.url).toMatch(/^https?:\/\//);
      expect(c.address || c.phone).toBeTruthy();
      expect(!!c.tel).toBe(!!c.phone);
      if (c.tel) {
        expect(c.tel).toMatch(/^\+60\d{7,10}$/);
        expect('+6' + c.phone!.replace(/\D/g, '')).toBe(c.tel);
      }
    }
  });

  it('shows the chosen district alone, and all of them for the whole state', () => {
    expect(contactsFor('kinta').map((c) => c.district)).toEqual(['kinta']);
    expect(contactsFor('state')).toHaveLength(12);
  });
});
