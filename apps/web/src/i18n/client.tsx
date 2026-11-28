'use client';

import { createContext, useContext, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { LANG_COOKIE, type Lang } from './core';

const LangContext = createContext<Lang>('en');

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

/** EN | BM switch: saves the choice for a year and re-renders the page in that language. */
export function LangSwitch({ className = '' }: { className?: string }) {
  const lang = useLang();
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (l: Lang) => {
    if (l === lang) return;
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    start(() => router.refresh());
  };
  return (
    <div role="group" aria-label="Language / Bahasa" className={`flex rounded-full bg-secondary p-0.5 text-xs font-medium ${pending ? 'opacity-60' : ''} ${className}`}>
      {(
        [
          ['en', 'EN', 'English'],
          ['ms', 'BM', 'Bahasa Melayu'],
        ] as const
      ).map(([l, short, full]) => (
        <button
          key={l}
          type="button"
          lang={l === 'ms' ? 'ms' : 'en'}
          aria-pressed={lang === l}
          aria-label={full}
          onClick={() => set(l)}
          className={`rounded-full px-3 py-1.5 ${lang === l ? 'bg-white text-primary shadow-sm' : 'text-ink/60 hover:text-ink'}`}
        >
          {short}
        </button>
      ))}
    </div>
  );
}
