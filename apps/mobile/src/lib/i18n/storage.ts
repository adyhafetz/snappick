import AsyncStorage from '@react-native-async-storage/async-storage';

import { applyLanguage, type Lang } from './index';

const KEY = 'snappick_language';

/** The saved choice; without one, Malay when the phone is set to Malay, otherwise English. */
export async function loadLanguage(): Promise<void> {
  let saved: string | null = null;
  try {
    saved = await AsyncStorage.getItem(KEY);
  } catch {
    // Fall back to the phone's language.
  }
  if (saved === 'en' || saved === 'ms') applyLanguage(saved);
  else applyLanguage(/^ms\b/i.test(Intl.DateTimeFormat().resolvedOptions().locale) ? 'ms' : 'en');
}

export async function chooseLanguage(lang: Lang): Promise<void> {
  applyLanguage(lang);
  try {
    await AsyncStorage.setItem(KEY, lang);
  } catch {
    // The choice still applies until the app closes.
  }
}
