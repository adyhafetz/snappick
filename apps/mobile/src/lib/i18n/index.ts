/**
 * The app's two languages. English (British) is the source text; `tr()` looks the Bahasa Melayu up in `ms.ts`.
 * Plain module state with no native imports, so pure modules and their tests can use it. The root layout re-mounts the
 * screens when the language changes, so `tr()` can be called anywhere that runs during rendering or in an event.
 * Text kept in a constant outside a function is marked with `msg()` and translated with `tr()` where it is shown.
 */
import { MS } from './ms';

export type Lang = 'en' | 'ms';

let current: Lang = 'en';
const listeners = new Set<() => void>();

export function getLanguage(): Lang {
  return current;
}

export function applyLanguage(lang: Lang): void {
  if (lang === current) return;
  current = lang;
  for (const listener of listeners) listener();
}

export function subscribeLanguage(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The text in the chosen language, with `{name}` parts replaced. */
export function tr(text: string, values?: Record<string, string | number>): string {
  const found = current === 'ms' ? MS[text] ?? text : text;
  if (!values) return found;
  return found.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole));
}

/** Marks a text for translation without translating it yet. */
export const msg = <T extends string>(text: T): T => text;

/** The locale for dates and times. English leaves the phone's own setting in charge. */
export function dateLocale(): 'ms-MY' | undefined {
  return current === 'ms' ? 'ms-MY' : undefined;
}
