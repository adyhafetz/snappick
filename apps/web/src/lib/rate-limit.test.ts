import { describe, expect, it } from 'vitest';
import { clientKey, createLimiter, trustedHops } from './rate-limit';

const h = (o: Record<string, string>) => new Headers(o);

describe('clientKey', () => {
  it('reads from the right, ignoring spoofed leftmost values', () => {
    expect(clientKey(h({ 'x-forwarded-for': '1.1.1.1, 9.9.9.9' }), 1)).toBe('9.9.9.9');
    expect(clientKey(h({ 'x-forwarded-for': '6.6.6.6, 1.1.1.1, 9.9.9.9' }), 2)).toBe('1.1.1.1');
  });
  it('falls back to x-real-ip when the header is too short, then to one shared key', () => {
    expect(clientKey(h({ 'x-forwarded-for': '9.9.9.9', 'x-real-ip': '8.8.8.8' }), 2)).toBe('8.8.8.8');
    expect(clientKey(h({}), 1)).toBe('unknown');
  });
  it('ignores proxy headers with zero hops', () => {
    expect(clientKey(h({ 'x-forwarded-for': '1.1.1.1' }), 0)).toBe('unknown');
  });
  it('parses the hop setting', () => {
    expect(trustedHops(undefined)).toBe(1);
    expect(trustedHops('2')).toBe(2);
    expect(trustedHops('abc')).toBe(1);
  });
});

describe('createLimiter', () => {
  it('limits per key and is not bypassed by a changed leftmost value', () => {
    const limited = createLimiter(2, 60_000);
    const req = (spoof: string) => new Request('http://x', { headers: { 'x-forwarded-for': `${spoof}, 9.9.9.9` } });
    expect(limited(req('1.1.1.1'))).toBe(false);
    expect(limited(req('2.2.2.2'))).toBe(false);
    expect(limited(req('3.3.3.3'))).toBe(true);
  });
});
