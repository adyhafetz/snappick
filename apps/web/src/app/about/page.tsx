import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BarChart3, HandHeart, Recycle, ShieldCheck } from 'lucide-react';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { ABOUT } from '@/content/about';
import { pick } from '@/i18n/core';
import { getLang } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = pick(await getLang(), ABOUT);
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: { canonical: '/about' },
    openGraph: { title: `${t.metaTitle} | SnapPick`, description: t.metaDescription, url: '/about' },
  };
}

const ICONS = [Recycle, HandHeart, ShieldCheck, BarChart3];

const DATASETS: { name: string; by: string; licence: string; url?: string }[] = [
  { name: 'Garbage Classification V2', by: 'Suman Kunwar', licence: 'see source' },
  { name: 'Malaysian Trash Annotation', by: 'K. X. Larm and A. Lawi', licence: 'CC BY 4.0', url: 'https://huggingface.co/datasets/larmkaixian/malaysia-trash-annotation' },
  { name: 'Real-World Garbage-Waste Classification (5 classes)', by: 'Roboflow Universe', licence: 'CC BY 4.0' },
  { name: 'Household Waste', by: 'Roboflow Universe', licence: 'CC BY 4.0' },
  { name: 'MRS-YOLO waste dataset', by: 'Ren, Li and Gao', licence: 'Apache-2.0' },
  { name: 'Bower Waste annotations', by: 'Bower, Sugi Group AB', licence: 'MIT', url: 'https://huggingface.co/datasets/BowerApp/bower-waste-annotations' },
];

export default async function About() {
  const t = pick(await getLang(), ABOUT);
  return (
    <>
      <SiteHeader />
      <main>
        <section className="bg-secondary/60">
          <div className="mx-auto max-w-4xl px-5 pb-16 pt-14 md:pt-20">
            <h1 className="text-5xl font-bold leading-[1.05] sm:text-6xl">
              {t.titleBefore}<span className="text-primary">{t.titleWord}</span>{t.titleAfter}
            </h1>
            <p className="mt-6 max-w-2xl text-lg text-ink/75">
              {t.lead}
            </p>
          </div>
        </section>

        {/* Why */}
        <section className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-3xl font-bold">{t.whyTitle}</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {t.stats.map(([v, s]) => (
              <div key={v} className="rounded-3xl bg-ink p-8 text-white">
                <p className="text-6xl font-bold tabular-nums">{v}</p>
                <p className="mt-3 text-white/80">{s}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 max-w-3xl text-ink/75">{t.whyText}</p>
        </section>

        {/* How */}
        <section className="bg-secondary/60 py-16">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="text-3xl font-bold">{t.howTitle}</h2>
            <ol className="mt-8 grid gap-5 md:grid-cols-3">
              {t.steps.map(([h, d], i) => (
                <li key={h} className="rounded-3xl bg-white p-7 ring-1 ring-border">
                  <span className="text-4xl font-bold tabular-nums text-primary">{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="mt-3 text-xl font-bold">{h}</h3>
                  <p className="mt-2 text-ink/75">{d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Principles */}
        <section className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-3xl font-bold">{t.standTitle}</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {t.pillars.map(([h, d], i) => {
              const Icon = ICONS[i];
              return (
                <div key={h} className="rounded-3xl bg-card p-7 ring-1 ring-border">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary text-primary">
                    <Icon size={22} />
                  </span>
                  <h3 className="mt-4 text-lg font-bold">{h}</h3>
                  <p className="mt-2 text-sm text-ink/75">{d}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Technology */}
        <section className="bg-ink py-16 text-white">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="text-3xl font-bold">{t.hoodTitle}</h2>
            <dl className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {t.tech.map(([h, d]) => (
                <div key={h} className="rounded-3xl bg-white/10 p-6 ring-1 ring-white/15">
                  <dt className="text-sm font-medium uppercase tracking-wider text-brandAmber">{h}</dt>
                  <dd className="mt-2 text-white/85">{d}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Pilot and credits */}
        <section className="mx-auto max-w-4xl px-5 py-16">
          <h2 className="text-3xl font-bold">{t.pilotTitle}</h2>
          <p className="mt-4 text-ink/75">{t.pilot[0]}</p>
          <p className="mt-4 text-ink/75">{t.pilot[1]}</p>

          <h3 className="mt-12 text-xl font-bold">{t.creditsTitle}</h3>
          <p className="mt-2 text-sm text-ink/70">{t.creditsLead}</p>
          <ul className="mt-4 divide-y divide-border rounded-3xl bg-card text-sm ring-1 ring-border">
            {DATASETS.map((d) => (
              <li key={d.name} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3">
                <span>
                  {d.url ? (
                    <a href={d.url} target="_blank" rel="noopener noreferrer" className="font-medium underline hover:text-primary">
                      {d.name}
                    </a>
                  ) : (
                    <span className="font-medium">{d.name}</span>
                  )}{' '}
                  <span className="text-ink/60">{t.by} {d.by}</span>
                </span>
                <span className="rounded-full bg-secondary px-3 py-1 text-xs text-primary">{d.licence === 'see source' ? t.seeSource : d.licence}</span>
              </li>
            ))}
          </ul>

          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/download" className="press inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-medium text-white hover:bg-primary-dark">
              {t.download} <ArrowRight size={18} />
            </Link>
            <Link href="/dashboard" className="press rounded-full border border-ink/20 px-6 py-3 font-medium hover:bg-secondary">{t.dashboard}</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
