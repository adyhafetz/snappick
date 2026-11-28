import type { Metadata } from 'next';
import Link from 'next/link';
import { Download, ShieldCheck } from 'lucide-react';
import { Phone } from '@/components/Phone';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { DOWNLOAD } from '@/content/download';
import { pick } from '@/i18n/core';
import { getLang } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = pick(await getLang(), DOWNLOAD);
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: { canonical: '/download' },
    openGraph: { title: `${t.metaTitle} | SnapPick`, description: t.metaDescription, url: '/download' },
  };
}

export default async function DownloadPage() {
  const t = pick(await getLang(), DOWNLOAD);
  const url = process.env.NEXT_PUBLIC_APK_URL;
  const version = process.env.NEXT_PUBLIC_APK_VERSION;
  const size = process.env.NEXT_PUBLIC_APK_SIZE;
  const sha = process.env.NEXT_PUBLIC_APK_SHA256;

  return (
    <>
      <SiteHeader />
      <main>
        {/* Download */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute -right-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-secondary" aria-hidden />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-14 md:grid-cols-[1.15fr_0.85fr] md:pt-20">
            <div>
              <h1 className="text-5xl font-bold leading-[1.05] sm:text-6xl">{t.title}</h1>
              <p className="mt-5 max-w-lg text-lg text-ink/75">{t.lead}</p>

              <div className="mt-8 max-w-lg rounded-3xl bg-white p-6 shadow-sm ring-1 ring-border">
                {url ? (
                  <>
                    <a href={url} className="press inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 font-medium text-white hover:bg-primary-dark">
                      <Download size={18} /> {t.button}
                    </a>
                    <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
                      {version && (
                        <div>
                          <dt className="text-ink/60">{t.version}</dt>
                          <dd className="font-medium">{version}</dd>
                        </div>
                      )}
                      {size && (
                        <div>
                          <dt className="text-ink/60">{t.size}</dt>
                          <dd className="font-medium">{size}</dd>
                        </div>
                      )}
                      {sha && (
                        <div className="col-span-2">
                          <dt className="text-ink/60">SHA-256</dt>
                          <dd className="break-all font-mono text-xs">{sha}</dd>
                        </div>
                      )}
                    </dl>
                  </>
                ) : (
                  <>
                    <p className="font-medium">{t.soonTitle}</p>
                    <p className="mt-1 text-sm text-ink/70">{t.soonText}</p>
                  </>
                )}
              </div>
            </div>
            <div className="flex justify-center">
              <Phone src="/screens/home.webp" alt={t.phoneAlt} className="rotate-[3deg]" width={280} />
            </div>
          </div>
        </section>

        {/* What you need */}
        <section className="bg-secondary/60 py-16">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="text-3xl font-bold">{t.beforeTitle}</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {t.needs.map(([h, d]) => (
                <div key={h} className="rounded-3xl bg-white p-6 ring-1 ring-border">
                  <h3 className="font-bold">{h}</h3>
                  <p className="mt-2 text-sm text-ink/70">{d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Install */}
        <section className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-3xl font-bold">{t.stepsTitle}</h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {t.steps.map(([h, d], i) => (
              <li key={h} className="rounded-3xl bg-card p-6 ring-1 ring-border">
                <span className="text-4xl font-bold tabular-nums text-primary">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="mt-3 font-bold">{h}</h3>
                <p className="mt-2 text-sm text-ink/70">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Permissions and safety */}
        <section className="mx-auto grid max-w-6xl gap-6 px-5 pb-20 md:grid-cols-2">
          <div className="rounded-3xl bg-card p-7 ring-1 ring-border">
            <h2 className="text-2xl font-bold">{t.permsTitle}</h2>
            <ul className="mt-5 space-y-4">
              {t.perms.map(([h, d]) => (
                <li key={h}>
                  <p className="font-medium">{h}</p>
                  <p className="text-sm text-ink/70">{d}</p>
                </li>
              ))}
            </ul>
            <Link href="/privacy" className="mt-6 inline-block text-sm font-medium text-primary hover:underline">{t.dataLink}</Link>
          </div>
          <div className="rounded-3xl bg-card p-7 ring-1 ring-border">
            <h2 className="flex items-center gap-2 text-2xl font-bold">
              <ShieldCheck className="text-primary" /> {t.safeTitle}
            </h2>
            <ul className="mt-5 space-y-4 text-sm text-ink/75">
              <li>{t.safe[0]}</li>
              <li>{t.checkLabel} <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs">Get-FileHash snappick.apk</code></li>
              <li>{t.safe[1]}</li>
              <li>{t.safe[2]}</li>
            </ul>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
