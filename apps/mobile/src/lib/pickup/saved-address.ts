import AsyncStorage from '@react-native-async-storage/async-storage';

/** The address and pin of the last request, kept on this phone separately for each account. */
export type SavedAddress = {
  unitNumber: string;
  street: string;
  landmark: string;
  accessInstructions: string;
  /** [longitude, latitude] of the pin that was submitted. */
  point: [number, number] | null;
};

// Older versions stored one address for the whole phone, so the next account saw it. It is removed on sight.
const SHARED_KEY = 'snappick:last-pickup-address';
const keyFor = (userId: string) => `${SHARED_KEY}:${userId}`;

export function parseSavedAddress(stored: string | null): SavedAddress | null {
  if (!stored) return null;
  try {
    const raw: unknown = JSON.parse(stored);
    if (!raw || typeof raw !== 'object') return null;
    const record = raw as Record<string, unknown>;
    const text = (name: string) => (typeof record[name] === 'string' ? (record[name] as string) : '');
    const point = record.point;
    const valid = Array.isArray(point) && point.length === 2 && point.every((n) => typeof n === 'number' && Number.isFinite(n))
      && Math.abs(point[0] as number) <= 180 && Math.abs(point[1] as number) <= 90;
    return {
      unitNumber: text('unitNumber'),
      street: text('street'),
      landmark: text('landmark'),
      accessInstructions: text('accessInstructions'),
      point: valid ? [point[0] as number, point[1] as number] : null,
    };
  } catch {
    return null;
  }
}

export async function loadSavedAddress(userId: string): Promise<SavedAddress | null> {
  await AsyncStorage.removeItem(SHARED_KEY);
  return parseSavedAddress(await AsyncStorage.getItem(keyFor(userId)));
}

export async function saveAddress(userId: string, address: SavedAddress): Promise<void> {
  await AsyncStorage.setItem(keyFor(userId), JSON.stringify(address));
}

export async function clearSavedAddress(userId: string): Promise<void> {
  await AsyncStorage.multiRemove([SHARED_KEY, keyFor(userId)]);
}
