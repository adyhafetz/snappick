import type { Lang } from './i18n';

export type WebPage = 'home' | 'dashboard' | 'feedback' | 'privacy';

const PATHS: Record<WebPage, string> = { home: '/', dashboard: '/dashboard', feedback: '/feedback', privacy: '/privacy' };

/** The page's address, or null when no website address is configured. The feedback form is told it came from the app. */
export function webPageUrl(base: string | undefined, page: WebPage, lang: Lang): string | null {
  const root = (base ?? '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\/\S+$/.test(root)) return null;
  return `${root}${PATHS[page]}?${page === 'feedback' ? 'source=app&' : ''}lang=${lang}`;
}
