import { describe, expect, it, vi } from 'vitest';
import { subscribeMarketplace } from './marketplace-channel';

const mock = vi.hoisted(() => {
  const state = { broadcast: () => {}, created: 0, removed: 0 };
  return {
    state,
    supabase: {
      channel: () => {
        state.created++;
        const ch = {
          on: (_t: string, _f: unknown, cb: () => void) => { state.broadcast = cb; return ch; },
          subscribe: (cb: (s: string) => void) => { cb('SUBSCRIBED'); return ch; },
        };
        return ch;
      },
      removeChannel: async () => { state.removed++; },
    },
  };
});
vi.mock('@/lib/supabase', () => ({ supabase: mock.supabase }));

describe('marketplace channel', () => {
  it('keeps the other screen listening when one leaves', () => {
    const activity = vi.fn(), collect = vi.fn(), status = vi.fn();
    const leaveCollect = subscribeMarketplace(collect, status);
    const leaveActivity = subscribeMarketplace(activity);
    expect(mock.state.created).toBe(1);

    leaveActivity();
    mock.state.broadcast();
    expect(collect).toHaveBeenCalledTimes(1);
    expect(activity).not.toHaveBeenCalled();
    expect(mock.state.removed).toBe(0);

    leaveCollect();
    expect(mock.state.removed).toBe(1);
    expect(status).toHaveBeenCalledWith('SUBSCRIBED');
  });
});
