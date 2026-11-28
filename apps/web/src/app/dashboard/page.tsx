import type { Metadata } from 'next';
import { Dashboard } from '@/components/Dashboard';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { fetchSnapshot } from '@/lib/data';
import { llmConfigured } from '@/lib/llm';
import { DASHBOARD } from '@/content/dashboard';
import { pick } from '@/i18n/core';
import { getLang } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = pick(await getLang(), DASHBOARD);
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: { canonical: '/dashboard' },
    openGraph: { title: `${t.metaTitle} | SnapPick`, description: t.metaDescription, url: '/dashboard' },
  };
}
export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const t = pick(await getLang(), DASHBOARD);
  let snapshot;
  let error: string | null = null;
  try {
    snapshot = await fetchSnapshot();
  } catch (e) {
    console.error('dashboard: could not load the statistics', e);
    error = t.loadError;
  }
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 pb-16 pt-10">
        <h1 className="mb-6 text-4xl font-bold">{t.title}</h1>
        {snapshot ? (
          <Dashboard snapshot={snapshot} aiEnabled={llmConfigured()} />
        ) : (
          <p className="rounded-3xl bg-card p-6 ring-1 ring-border">{error}</p>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
