import { describe, expect, it } from 'vitest';
import { pickupIdFromNotification } from './notification-target';

describe('notification target', () => {
  it('accepts a pickup id only', () => {
    expect(pickupIdFromNotification({ request_id: '0b6f0c1e-2f53-4c6a-9a43-7f7f1d0b9d11' })).toBe('0b6f0c1e-2f53-4c6a-9a43-7f7f1d0b9d11');
    expect(pickupIdFromNotification({ request_id: '../profile' })).toBeNull();
    expect(pickupIdFromNotification({})).toBeNull();
    expect(pickupIdFromNotification(null)).toBeNull();
  });
});
