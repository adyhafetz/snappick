import type { Metadata } from 'next';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { PRIVACY } from '@/content/privacy';
import { pick } from '@/i18n/core';
import { getLang } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = pick(await getLang(), PRIVACY);
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: { canonical: '/privacy' },
    openGraph: { title: `${t.metaTitle} | SnapPick`, description: t.metaDescription, url: '/privacy' },
  };
}

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="scroll-mt-24 text-2xl font-bold sm:text-3xl">
      {children}
    </h2>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 space-y-3 text-ink/80">
      {items.map((p) => (
        <li key={p} className="flex gap-3">
          <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden />
          <span>{p}</span>
        </li>
      ))}
    </ul>
  );
}

function Terms({ rows, wide = false }: { rows: [string, string][]; wide?: boolean }) {
  return (
    <dl className="mt-6 divide-y divide-border rounded-3xl bg-card ring-1 ring-border">
      {rows.map(([t, d]) => (
        <div key={t} className={`grid gap-1 px-6 py-4 sm:gap-6 ${wide ? 'sm:grid-cols-[200px_1fr]' : 'sm:grid-cols-[160px_1fr]'}`}>
          <dt className="font-medium">{t}</dt>
          <dd className="text-ink/75">{d}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function Privacy() {
  const t = pick(await getLang(), PRIVACY);
  const title = (id: string) => t.toc.find(([k]) => k === id)![1];
  return (
    <>
      <SiteHeader />
      <main>
        <section className="bg-secondary/60">
          <div className="mx-auto max-w-6xl px-5 pb-12 pt-14 md:pt-20">
            <h1 className="text-5xl font-bold leading-[1.05] sm:text-6xl">{t.title}</h1>
            <p className="mt-5 max-w-2xl text-lg text-ink/75">{t.lead}</p>
            <p className="mt-4 text-sm text-ink/60">{t.updated}</p>
          </div>
        </section>

        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-14 lg:grid-cols-[220px_1fr]">
          <nav aria-label={t.onPage} className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">{t.onPage}</p>
            <ol className="mt-4 space-y-2 text-sm">
              {t.toc.map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} className="text-ink/70 hover:text-primary">{label}</a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="min-w-0 max-w-3xl space-y-14">
            <section>
              <p className="rounded-3xl bg-ink p-7 text-white/85">
                <span className="font-bold text-white">{t.shortLabel}</span> {t.short}
              </p>
            </section>

            <section>
              <H2 id="collect">{title('collect')}</H2>
              <Terms rows={t.collect} />
              <p className="mt-4 text-sm text-ink/70">{t.collectNote}</p>
            </section>

            <section>
              <H2 id="use">{title('use')}</H2>
              <List items={t.use} />
              <p className="mt-4 text-ink/75">{t.useNote}</p>
            </section>

            <section>
              <H2 id="who">{title('who')}</H2>
              <div className="mt-6 overflow-x-auto rounded-3xl ring-1 ring-border">
                <table className="w-full min-w-[560px] bg-card text-left text-sm">
                  <thead className="bg-secondary text-ink">
                    <tr>
                      {t.whoHead.map((h) => (
                        <th key={h} className="px-5 py-3 font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-ink/80">
                    {t.who.map(([a, b, c]) => (
                      <tr key={a}>
                        <td className="px-5 py-3 font-medium text-ink">{a}</td>
                        <td className="px-5 py-3">{b}</td>
                        <td className="px-5 py-3">{c}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <H2 id="third">{title('third')}</H2>
              <Terms rows={t.third} wide />
            </section>

            <section>
              <H2 id="google">{title('google')}</H2>
              <List items={t.google} />
            </section>

            <section>
              <H2 id="keep">{title('keep')}</H2>
              <List items={t.keep} />
            </section>

            <section>
              <H2 id="rights">{title('rights')}</H2>
              <List items={t.rights} />
            </section>

            <section>
              <H2 id="security">{title('security')}</H2>
              <List items={t.security} />
            </section>

            <section>
              <H2 id="policy">{title('policy')}</H2>
              <div className="mt-6 space-y-5">
                {t.policy.map(([h, items]) => (
                  <div key={h} className="rounded-3xl bg-card p-7 ring-1 ring-border">
                    <h3 className="text-lg font-bold">{h}</h3>
                    <List items={items} />
                  </div>
                ))}
              </div>
            </section>

            <section>
              <H2 id="changes">{title('changes')}</H2>
              <p className="mt-4 text-ink/75">{t.changes}</p>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
