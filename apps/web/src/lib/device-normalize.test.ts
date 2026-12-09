import { describe, expect, it } from 'vitest';
import { normalizeDevice } from './device-normalize';

describe('normalizeDevice', () => {
  it('names iPhones from short forms', () => {
    expect(normalizeDevice('Ip11')).toBe('iPhone 11');
    expect(normalizeDevice('iphone 14 pro max')).toBe('iPhone 14 Pro Max');
    expect(normalizeDevice('IPHONE15')).toBe('iPhone 15');
    expect(normalizeDevice('i phone xr')).toBe('iPhone XR');
    expect(normalizeDevice('iphone se')).toBe('iPhone SE');
  });
  it('fixes capitals and adds Galaxy for Samsung', () => {
    expect(normalizeDevice('honor 200')).toBe('Honor 200');
    expect(normalizeDevice('Samsung A25')).toBe('Samsung Galaxy A25');
    expect(normalizeDevice('samsung galaxy s24 ultra')).toBe('Samsung Galaxy S24 Ultra');
    expect(normalizeDevice('realme 10')).toBe('Realme 10');
    expect(normalizeDevice('Xiaomi Redmi K70')).toBe('Xiaomi Redmi K70');
    expect(normalizeDevice('oppo a6t 5g')).toBe('Oppo A6T 5G');
  });
  it('handles laptops and tablets', () => {
    expect(normalizeDevice('macbook air m2')).toBe('MacBook Air M2');
    expect(normalizeDevice('asus vivobook')).toBe('Asus VivoBook');
    expect(normalizeDevice('hp laptop')).toBe('HP Laptop');
    expect(normalizeDevice('ipad pro')).toBe('iPad Pro');
    expect(normalizeDevice('laptop')).toBe('Laptop');
  });
  it('keeps the model code the app adds and leaves good values alone', () => {
    expect(normalizeDevice('Poco F7 Ultra (24122RKC7G)')).toBe('Poco F7 Ultra (24122RKC7G)');
    expect(normalizeDevice('Samsung Galaxy Tab S6 Lite (SM-P613)')).toBe('Samsung Galaxy Tab S6 Lite (SM-P613)');
    expect(normalizeDevice('Oppo A6t 5G (CPH2853)')).toBe('Oppo A6t 5G (CPH2853)');
    expect(normalizeDevice('Redmi Note 10 (M2101K7AG)')).toBe('Redmi Note 10 (M2101K7AG)');
  });
  it('cleans spacing and limits the length', () => {
    expect(normalizeDevice('  honor    200 ')).toBe('Honor 200');
    expect(normalizeDevice('')).toBe('');
    expect(normalizeDevice('x'.repeat(200))).toHaveLength(60);
  });
});
