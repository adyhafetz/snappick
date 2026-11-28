import type { Lang } from './i18n';

export type WebPage = 'home' | 'dashboard' | 'feedback' | 'privacy';

const PATHS: Record<WebPage, string> = { home: '/', dashboard: '/dashboard', feedback: '/feedback', privacy: '/privacy' };

/** The page's address, or null when no website address is configured. The feedback form is told it came from the app
 * and which phone model it is (the person can change or clear it on the form). */
export function webPageUrl(base: string | undefined, page: WebPage, lang: Lang, device?: string | null): string | null {
  const root = (base ?? '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\/\S+$/.test(root)) return null;
  const model = page === 'feedback' ? (device ?? '').trim().slice(0, 60) : '';
  return `${root}${PATHS[page]}?${page === 'feedback' ? 'source=app&' : ''}lang=${lang}${model ? `&device=${encodeURIComponent(model)}` : ''}`;
}
