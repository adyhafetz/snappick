import 'server-only';
import { cookies } from 'next/headers';
import { isLang, LANG_COOKIE, type Lang } from './core';

/** The visitor's language: their saved choice, otherwise English. `?lang=ms` links are turned into the cookie by the middleware. */
export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : 'en';
}
