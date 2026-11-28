import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, ChevronDown, ExternalLink } from 'lucide-react';
import { DashboardPreview } from '@/components/DashboardPreview';
import { FilmPlayer } from '@/components/FilmPlayer';
import { Phone } from '@/components/Phone';
import { RevealOnScroll } from '@/components/RevealOnScroll';
import { Logo, SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { FAQ, PERAK_ECO_NEWS } from '@/content/site';
import { HOME } from '@/content/home';
import { LOCALE, pick, type Lang } from '@/i18n/core';
import { getLang } from '@/i18n/server';
import { fetchSnapshot } from '@/lib/data';
import { districtSummaries, keyNumbers } from '@/lib/selectors';
import type { Snapshot } from '@/lib/snapshot';
import { SITE } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: { absolute: 'SnapPick | Recycling pickups and waste sorting app for Perak' },
  description: SITE.description,
  alternates: { canonical: '/' },
};

/** Structured data for search engines: the app, the film and the questions. */
function JsonLd({ lang }: { lang: Lang }) {
  const data = [
    {
      '@context': 'https://schema.org',
      '@type': 'MobileApplication',
      name: 'SnapPick',
      operatingSystem: 'Android',
      applicationCategory: 'LifestyleApplication',
      description: SITE.description,
      url: SITE.url,
      inLanguage: LOCALE[lang],
      areaServed: { '@type': 'State', name: 'Perak, Malaysia' },
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'MYR' },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      name: 'SnapPick: you snap it, your neighbours pick it',
      description: 'A 38-second film about SnapPick: sort household waste with one photo, book a pickup from collectors nearby and follow Perak’s progress.',
      thumbnailUrl: `${SITE.url}/film/poster.webp`,
      contentUrl: `${SITE.url}/film/snappick-film.mp4`,
      uploadDate: '2026-11-27',
      duration: 'PT38S',
      inLanguage: LOCALE[lang],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ[lang].map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
  ];
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}

export default async function Home() {
  const lang = await getLang();
  const t = pick(lang, HOME);
  let nums: { completed: number; households: number; districts: number } | null = null;
  let snapshot: Snapshot | null = null;
  try {
    const snap = await fetchSnapshot();
    snapshot = snap;
    const k = keyNumbers(snap, 'all', 'state');
    if (!k.suppressed) {
      const rows = districtSummaries(snap, 'all').filter((d) => !d.suppressed);
      nums = { completed: k.completed, households: k.households, districts: rows.length };
    }
  } catch {
    nums = null;
  }
  const fmt = (n: number) => n.toLocaleString(LOCALE[lang]);

  return (
    <>
      <JsonLd lang={lang} />
      <SiteHeader />
      <RevealOnScroll />
      <main>
        {/* Hero: the website's line on the left, the app on the right */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute -right-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-secondary" aria-hidden />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-14 md:grid-cols-[1.1fr_0.9fr] md:pt-20">
            <div>
              <h1 className="text-5xl font-bold leading-[1.05] sm:text-6xl lg:text-7xl">
                {t.hero.title.map((line, i) => (
                  <span key={i} className="block">
                    {line.map(([text, hl]) => (hl ? <span key={text} className="text-primary">{text}</span> : text))}
                  </span>
                ))}
              </h1>
              <p className="mt-6 max-w-lg text-lg text-ink/75">{t.hero.lead}</p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link href="/download" className="press inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 font-medium text-white shadow-sm hover:bg-primary-dark">
                  {t.hero.download} <ArrowRight size={18} />
                </Link>
                <Link href="/#how" className="press rounded-full border border-ink/20 px-7 py-3.5 font-medium text-ink hover:bg-secondary">
                  {t.hero.watch}
                </Link>
              </div>
            </div>
            <div className="relative flex justify-center pb-4">
              <Phone src="/screens/home.webp" alt={t.hero.phoneAlt} className="rotate-[3deg]" width={300} />
            </div>
          </div>
        </section>

        {/* The problem */}
        <section id="why" className="scroll-mt-20 bg-ink py-20 text-white">
          <div className="mx-auto max-w-6xl px-5">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-brandAmber">{t.why.eyebrow}</p>
            <h2 className="mt-3 max-w-2xl text-4xl font-bold">{t.why.title}</h2>
            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {t.why.stats.map((p) => (
                <div key={p.value} data-reveal="" className="rounded-[2rem] bg-white/10 p-8 ring-1 ring-white/15">
                  <p className="text-7xl font-bold tabular-nums text-white">{p.value}</p>
                  <p className="mt-4 text-lg text-white/80">{p.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works: the film */}
        <section id="how" className="scroll-mt-20 py-20">
          <div className="mx-auto max-w-6xl px-5">
            <div className="text-center">
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">{t.how.eyebrow}</p>
              <h2 className="mt-3 text-4xl font-bold sm:text-5xl">{t.how.title}</h2>
            </div>
            <div className="mx-auto mt-12 max-w-5xl" data-reveal="">
              <FilmPlayer src="/film/snappick-film.mp4" poster="/film/poster.webp" title={t.how.filmTitle} />
            </div>
          </div>
        </section>

        {/* Who it's for */}
        <section id="who" className="scroll-mt-20 bg-secondary/60 py-20">
          <div className="mx-auto max-w-6xl px-5">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">{t.who.eyebrow}</p>
            <h2 className="mt-3 max-w-2xl text-4xl font-bold">{t.who.title}</h2>
            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {t.who.cards.map((p) => (
                <article key={p.who} data-reveal="" className="flex flex-col rounded-[2rem] bg-white p-8 ring-1 ring-border">
                  <p className="text-sm font-medium uppercase tracking-wider text-primary">{p.who}</p>
                  <blockquote className="mt-4 text-2xl font-bold leading-snug">&ldquo;{p.quote}&rdquo;</blockquote>
                  <ul className="mt-8 space-y-3">
                    {p.points.map((x) => (
                      <li key={x} className="flex items-center gap-3 font-medium">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-white" aria-hidden>
                          <Check size={16} />
                        </span>
                        {x}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Dashboard */}
        <section id="dashboard" className="scroll-mt-20 overflow-hidden bg-ink py-24 text-white">
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 md:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-brandAmber">{t.dash.eyebrow}</p>
              <h2 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">{t.dash.title}</h2>
              <Link href="/dashboard" className="press mt-10 inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 font-medium text-ink hover:bg-secondary">
                {t.dash.open} <ArrowRight size={18} />
              </Link>
            </div>
            {snapshot && (
              <div data-reveal="" className="relative">
                <div className="pointer-events-none absolute -inset-10 rounded-full bg-primary/30 blur-3xl" aria-hidden />
                <div className="relative">
                  <DashboardPreview
                    snapshot={snapshot}
                    figures={[
                      [t.dash.kpis[0], nums ? fmt(nums.completed) : '–'],
                      [t.dash.kpis[1], nums ? fmt(nums.households) : '–'],
                      [t.dash.kpis[2], nums ? String(nums.districts) : '–'],
                    ]}
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* News: the same Perak recycling news as the app's Home tab */}
        <section id="news" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">{t.news.eyebrow}</p>
          <h2 className="mt-3 text-4xl font-bold">{t.news.title}</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {PERAK_ECO_NEWS.map((article) => ({ ...article, ...(lang === 'ms' ? article.ms : {}) })).map((n) => (
              <a key={n.id} data-reveal="" href={n.url} target="_blank" rel="noopener noreferrer" className="group flex flex-col overflow-hidden rounded-3xl bg-card ring-1 ring-border transition-shadow hover:shadow-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={n.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-[16/10] w-full object-cover" />
                <div className="flex flex-1 flex-col p-6">
                  <span className="w-fit rounded-full bg-secondary px-3 py-1 text-xs font-medium text-primary">{t.news.categories[n.category] ?? n.category}</span>
                  <h3 className="mt-4 text-lg font-bold leading-snug group-hover:text-primary">{n.title}</h3>
                  <p className="mt-2 flex-1 text-sm text-ink/75">{n.summary}</p>
                  <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-sm">
                    <span className="font-medium text-primary">{n.source}</span>
                    <span className="flex items-center gap-1 text-muted-foreground">
                      {n.publishedDate} <ExternalLink size={14} />
                    </span>
                  </div>
                </div>
              </a>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 pb-20">
          <h2 className="text-center text-4xl font-bold">{t.faqTitle}</h2>
          <div className="mt-8 space-y-3">
            {FAQ[lang].map((f) => (
              <details key={f.q} className="group rounded-2xl bg-card px-6 py-4 ring-1 ring-border">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {f.q}
                  <ChevronDown className="shrink-0 text-primary transition group-open:rotate-180" size={20} />
                </summary>
                <p className="mt-3 text-ink/75">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Call to action */}
        <section className="bg-secondary/60 py-20">
          <div className="mx-auto max-w-5xl px-5 text-center">
            <Logo className="mx-auto h-16 sm:h-20" />
            <h2 className="mt-8 text-3xl font-bold sm:text-4xl lg:whitespace-nowrap lg:text-5xl">{t.cta.title}</h2>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/download" className="press rounded-full bg-primary px-7 py-3.5 font-medium text-white hover:bg-primary-dark">{t.cta.download}</Link>
              <Link href="/dashboard" className="press rounded-full border border-ink/20 px-7 py-3.5 font-medium text-ink hover:bg-white">{t.cta.dashboard}</Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
