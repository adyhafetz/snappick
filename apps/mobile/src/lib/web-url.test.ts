import { describe, expect, it } from 'vitest';

import { webPageUrl } from './web-url';

describe('webPageUrl', () => {
  it('adds the page and the language', () => {
    expect(webPageUrl('https://snappick.example/', 'dashboard', 'ms')).toBe('https://snappick.example/dashboard?lang=ms');
    expect(webPageUrl('https://snappick.example', 'home', 'en')).toBe('https://snappick.example/?lang=en');
  });
  it('tells the feedback form it was opened from the app', () => {
    expect(webPageUrl('http://localhost:3002', 'feedback', 'en')).toBe('http://localhost:3002/feedback?source=app&lang=en');
  });
  it('gives nothing without a proper address', () => {
    for (const base of [undefined, '', '  ', 'snappick.example', 'javascript:alert(1)']) expect(webPageUrl(base, 'home', 'en')).toBeNull();
  });
});
