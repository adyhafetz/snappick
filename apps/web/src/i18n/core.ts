/** The website's two languages. English is British English; Malay is Bahasa Melayu as used in Malaysia. */
export type Lang = 'en' | 'ms';
export const LANGS: Lang[] = ['en', 'ms'];
export const LANG_COOKIE = 'snappick_lang';

export const isLang = (v: unknown): v is Lang => v === 'en' || v === 'ms';

/** The locale for dates and numbers, and the html lang attribute. */
export const LOCALE: Record<Lang, string> = { en: 'en-GB', ms: 'ms-MY' };

/** Picks the copy for the current language. */
export function pick<T>(lang: Lang, copy: Record<Lang, T>): T {
  return copy[lang] ?? copy.en;
}

/** Material keys as stored in the data, with their display names. */
export const MATERIAL_NAMES: Record<Lang, Record<string, string>> = {
  en: { plastic: 'Plastic', glass: 'Glass', metal: 'Metal', paper: 'Paper', food_waste: 'Food waste', general_waste: 'General waste' },
  ms: { plastic: 'Plastik', glass: 'Kaca', metal: 'Logam', paper: 'Kertas', food_waste: 'Sisa makanan', general_waste: 'Sisa am' },
};

export function materialName(lang: Lang, key: string): string {
  return MATERIAL_NAMES[lang][key] ?? key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}
