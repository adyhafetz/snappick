import type { Metadata } from 'next';
import { FeedbackForm } from '@/components/FeedbackForm';
import { deviceLabel } from '@/lib/devices';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { pick } from '@/i18n/core';
import { getLang } from '@/i18n/server';

export const metadata: Metadata = {
  title: 'Feedback',
  description: 'Help evaluate SnapPick: a short anonymous user acceptance and usability (SUS) questionnaire.',
  alternates: { canonical: '/feedback' },
  robots: { index: false, follow: true },
};

const COPY = {
  en: { title: 'Help us improve SnapPick', lead: 'Try the app or the dashboard, then tell us how it went. One form for residents, collectors and dashboard viewers.' },
  ms: { title: 'Bantu kami menambah baik SnapPick', lead: 'Cuba aplikasi atau papan pemuka, kemudian beritahu kami pengalaman anda. Satu borang untuk penduduk, pengutip dan pengguna papan pemuka.' },
};

export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ source?: string; device?: string }> }) {
  const t = pick(await getLang(), COPY);
  const query = await searchParams;
  const source = query.source === 'app' ? 'app' : 'web';
  const device = typeof query.device === 'string' ? deviceLabel(query.device) : '';
  return (
    <>
      <SiteHeader />
      <main>
        <section className="bg-secondary/60">
          <div className="mx-auto max-w-3xl px-5 pb-12 pt-14 md:pt-20">
            <h1 className="text-4xl font-bold leading-tight sm:text-5xl">{t.title}</h1>
            <p className="mt-4 text-lg text-ink/75">{t.lead}</p>
          </div>
        </section>
        <div className="mx-auto max-w-3xl px-5 py-12">
          <FeedbackForm source={source} device={device} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
