import AsyncStorage from '@react-native-async-storage/async-storage';

// The signed-in person's own profile, kept on the phone so the app can start (and scan) without a connection.
const keyFor = (userId: string) => `snappick:profile:${userId}`;

export async function cacheProfile(userId: string, profile: object): Promise<void> {
  await AsyncStorage.setItem(keyFor(userId), JSON.stringify(profile)).catch(() => undefined);
}

export async function cachedProfile<T extends { id: string }>(userId: string): Promise<T | null> {
  try {
    const stored = await AsyncStorage.getItem(keyFor(userId));
    const parsed = stored ? (JSON.parse(stored) as T) : null;
    return parsed?.id === userId ? parsed : null;
  } catch {
    return null;
  }
}

export async function clearCachedProfile(userId: string): Promise<void> {
  await AsyncStorage.removeItem(keyFor(userId)).catch(() => undefined);
}
