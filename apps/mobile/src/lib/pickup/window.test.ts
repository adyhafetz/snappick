import { describe, expect, it } from 'vitest';
import { buildPickupWindow, dayLabel, windowStillAhead, startsWellBefore } from './window';

describe('pickup window', () => {
  const now = new Date(2026, 10, 12, 22, 30);

  it('builds tomorrow morning and afternoon in local time', () => {
    const morning = buildPickupWindow(1, 'morning', now);
    expect(new Date(morning.start).getDate()).toBe(13);
    expect(new Date(morning.start).getHours()).toBe(9);
    expect(new Date(morning.end).getHours()).toBe(12);
    const afternoon = buildPickupWindow(3, 'afternoon', now);
    expect(new Date(afternoon.start).getDate()).toBe(15);
    expect(new Date(afternoon.start).getHours()).toBe(13);
    expect(new Date(afternoon.end).getHours()).toBe(16);
  });

  it('labels days plainly', () => {
    expect(dayLabel(1)).toBe('Tomorrow');
    expect(dayLabel(2)).toBe('In 2 days');
  });

  it('knows whether an old window can be reused', () => {
    expect(windowStillAhead(new Date(2026, 10, 13, 9).toISOString(), now)).toBe(true);
    expect(windowStillAhead(new Date(2026, 10, 12, 9).toISOString(), now)).toBe(false);
    expect(windowStillAhead(null, now)).toBe(false);
  });
});

describe('startsWellBefore', () => {
  const now = new Date('2026-11-29T08:00:00Z');
  it('asks only when the window is more than two hours away', () => {
    expect(startsWellBefore('2026-11-30T01:00:00Z', now)).toBe(true);
    expect(startsWellBefore('2026-11-29T10:00:00Z', now)).toBe(false);
    expect(startsWellBefore('2026-11-29T07:00:00Z', now)).toBe(false);
    expect(startsWellBefore(null, now)).toBe(false);
  });
});
