import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { TERMS } from '@/content/terms';
import { pick } from '@/i18n/core';
import { getLang } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = pick(await getLang(), TERMS);
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: { canonical: '/terms' },
    openGraph: { title: `${t.metaTitle} | SnapPick`, description: t.metaDescription, url: '/terms' },
  };
}

export default async function Terms() {
  const t = pick(await getLang(), TERMS);
  return (
    <>
      <SiteHeader />
      <main>
        <section className="bg-secondary/60">
          <div className="mx-auto max-w-3xl px-5 pb-12 pt-14 md:pt-20">
            <h1 className="text-5xl font-bold leading-[1.05] sm:text-6xl">{t.title}</h1>
            <p className="mt-5 text-lg text-ink/75">{t.lead}</p>
            <p className="mt-4 text-sm text-ink/60">{t.updated}</p>
          </div>
        </section>
        <div className="mx-auto max-w-3xl space-y-12 px-5 py-14">
          {t.sections.map(([heading, items], i) => (
            <section key={heading}>
              <h2 className="text-2xl font-bold sm:text-3xl">
                <span className="mr-2 text-primary">{i + 1}.</span>
                {heading}
              </h2>
              <ul className="mt-4 space-y-3 text-ink/80">
                {items.map((p) => (
                  <li key={p} className="flex gap-3">
                    <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="rounded-3xl bg-card p-7 text-ink/80 ring-1 ring-border">
            {t.privacyNote}{' '}
            <Link href="/privacy" className="font-medium text-primary underline">{t.privacyLink}</Link>.
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
