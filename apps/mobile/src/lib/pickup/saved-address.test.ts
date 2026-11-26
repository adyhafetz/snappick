import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSavedAddress, loadSavedAddress, parseSavedAddress, saveAddress } from './saved-address';

const store = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => store.get(k) ?? null,
    setItem: async (k: string, v: string) => void store.set(k, v),
    removeItem: async (k: string) => void store.delete(k),
    multiRemove: async (ks: string[]) => ks.forEach((k) => store.delete(k)),
  },
}));

const address = { unitNumber: '12A', street: 'Jalan Satu', landmark: '', accessInstructions: '', point: [101.1, 4.6] as [number, number] };

describe('saved pickup address', () => {
  beforeEach(() => store.clear());

  it('is only returned to the account that saved it', async () => {
    await saveAddress('user-a', address);
    expect(await loadSavedAddress('user-a')).toEqual(address);
    expect(await loadSavedAddress('user-b')).toBeNull();
  });

  it('removes the old address that was shared by the whole phone', async () => {
    store.set('snappick:last-pickup-address', JSON.stringify(address));
    expect(await loadSavedAddress('user-b')).toBeNull();
    expect(store.size).toBe(0);
  });

  it('can be cleared for one account', async () => {
    await saveAddress('user-a', address);
    await clearSavedAddress('user-a');
    expect(await loadSavedAddress('user-a')).toBeNull();
  });

  it('ignores broken data and impossible pins', () => {
    expect(parseSavedAddress('not json')).toBeNull();
    expect(parseSavedAddress(JSON.stringify({ street: 'x', point: [999, 4] }))?.point).toBeNull();
    expect(parseSavedAddress(JSON.stringify({ street: 'x' }))?.point).toBeNull();
  });
});
