import type { Metadata, Viewport } from 'next';
import { SITE } from '@/lib/seo';
import { LOCALE } from '@/i18n/core';
import { getLang } from '@/i18n/server';
import { LangProvider } from '@/i18n/client';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: 'SnapPick | Recycling pickups and waste sorting app for Perak', template: '%s | SnapPick' },
  description: SITE.description,
  keywords: [...SITE.keywords],
  applicationName: SITE.name,
  alternates: { canonical: '/' },
  icons: { icon: '/brand/logo.svg' },
  openGraph: {
    type: 'website',
    siteName: SITE.name,
    locale: 'en_GB',
    alternateLocale: ['ms_MY'],
    url: '/',
    title: 'SnapPick: you snap it, your neighbours pick it',
    description: SITE.description,
    images: [{ url: SITE.ogImage, width: 1200, height: 630, alt: 'SnapPick: You Snap It, Your Neighbours Pick It' }],
    videos: [{ url: '/film/snappick-film.mp4', width: 1920, height: 1080, type: 'video/mp4' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SnapPick: you snap it, your neighbours pick it',
    description: SITE.description,
    images: [SITE.ogImage],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: '#19806d' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={LOCALE[lang]}>
      <body className="min-h-screen font-sans antialiased">
        <LangProvider lang={lang}>{children}</LangProvider>
      </body>
    </html>
  );
}
