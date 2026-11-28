import { describe, expect, it } from 'vitest';
import { authUrl, folderQuery, grantedAll, quote, safeName, SCOPES, seal, unseal } from './core';

describe('authUrl', () => {
  it('asks for offline access to both scopes and carries the state', () => {
    const u = new URL(authUrl('id.apps', 'https://a.test/api/drive/callback', 'abc'));
    expect(u.origin).toBe('https://accounts.google.com');
    expect(u.searchParams.get('scope')).toBe(SCOPES.join(' '));
    expect(u.searchParams.get('access_type')).toBe('offline');
    expect(u.searchParams.get('prompt')).toBe('consent');
    expect(u.searchParams.get('state')).toBe('abc');
    expect(u.searchParams.get('redirect_uri')).toBe('https://a.test/api/drive/callback');
  });
});

describe('grantedAll', () => {
  it('needs every scope', () => {
    expect(grantedAll(`openid ${SCOPES.join(' ')}`)).toBe(true);
    expect(grantedAll(SCOPES[0])).toBe(false);
    expect(grantedAll('')).toBe(false);
  });
});

describe('queries', () => {
  it('escapes quotes and backslashes', () => {
    expect(quote("a'b\\c")).toBe("'a\\'b\\\\c'");
    expect(folderQuery('snappick', 'root')).toContain("name = 'snappick'");
  });
});

describe('safeName', () => {
  it('drops folders and keeps the ending', () => {
    expect(safeName('../../etc/passwd')).toBe('passwd');
    expect(safeName('C:\\x\\IMG 1.jpg')).toBe('IMG 1.jpg');
    expect(safeName('')).toBe('photo.jpg');
    const long = safeName(`${'a'.repeat(300)}.jpeg`);
    expect(long).toHaveLength(120);
    expect(long.endsWith('.jpeg')).toBe(true);
  });
});

describe('seal', () => {
  it('opens only with the same secret and rejects tampering', () => {
    const box = seal('refresh-token', 's1');
    expect(box).not.toContain('refresh-token');
    expect(unseal(box, 's1')).toBe('refresh-token');
    expect(unseal(box, 's2')).toBeNull();
    expect(unseal(box.slice(0, -4) + 'AAAA', 's1')).toBeNull();
    expect(unseal('junk', 's1')).toBeNull();
  });
});
