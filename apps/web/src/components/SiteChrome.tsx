import Link from 'next/link';
import { pick } from '@/i18n/core';
import { getLang } from '@/i18n/server';
import { LangSwitch } from '@/i18n/client';

const COPY = {
  en: {
    nav: [
      { href: '/#how', label: 'How it works' },
      { href: '/#who', label: 'Who it’s for' },
      { href: '/#news', label: 'News' },
      { href: '/download', label: 'Download' },
      { href: '/about', label: 'About' },
    ],
    dashboard: 'Dashboard',
    home: 'SnapPick home',
    blurb: 'One photo tells you what’s recyclable. One tap gets it collected from your door.',
    explore: 'Explore',
    more: 'SnapPick',
    links: { how: 'How it works', who: 'Who it’s for', news: 'News', download: 'Download', about: 'About', privacy: 'Privacy and policy', terms: 'Terms of service', feedback: 'Give feedback' },
  },
  ms: {
    nav: [
      { href: '/#how', label: 'Cara ia berfungsi' },
      { href: '/#who', label: 'Untuk siapa' },
      { href: '/#news', label: 'Berita' },
      { href: '/download', label: 'Muat turun' },
      { href: '/about', label: 'Tentang' },
    ],
    dashboard: 'Papan pemuka',
    home: 'Laman utama SnapPick',
    blurb: 'Satu foto beritahu anda apa yang boleh dikitar semula. Satu sentuhan, ia dikutip dari depan rumah anda.',
    explore: 'Teroka',
    more: 'SnapPick',
    links: { how: 'Cara ia berfungsi', who: 'Untuk siapa', news: 'Berita', download: 'Muat turun', about: 'Tentang', privacy: 'Privasi dan polisi', terms: 'Terma perkhidmatan', feedback: 'Beri maklum balas' },
  },
};

export function Logo({ className = 'h-8' }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/logo-full.svg" alt="SnapPick" className={`${className} w-auto`} />;
}

export async function SiteHeader() {
  const t = pick(await getLang(), COPY);
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3">
        <Link href="/" aria-label={t.home}>
          <Logo />
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          {t.nav.map((n) => (
            <Link key={n.href} href={n.href} className="hidden rounded-full px-3.5 py-2 text-ink/80 hover:bg-secondary lg:block">
              {n.label}
            </Link>
          ))}
          <LangSwitch className="ml-1" />
          <Link href="/dashboard" className="press ml-2 rounded-full bg-primary px-5 py-2.5 font-medium text-white shadow-sm hover:bg-primary-dark">
            {t.dashboard}
          </Link>
        </nav>
      </div>
    </header>
  );
}

export async function SiteFooter() {
  const t = pick(await getLang(), COPY);
  return (
    <footer className="bg-ink text-white/80">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-full-reversed.svg" alt="SnapPick" className="h-10 w-auto" />
          <p className="mt-4 max-w-xs text-sm">{t.blurb}</p>
        </div>
        <div>
          <p className="text-sm font-medium text-white">{t.explore}</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/dashboard" className="hover:text-white">{t.dashboard}</Link></li>
            <li><Link href="/#how" className="hover:text-white">{t.links.how}</Link></li>
            <li><Link href="/#who" className="hover:text-white">{t.links.who}</Link></li>
            <li><Link href="/#news" className="hover:text-white">{t.links.news}</Link></li>
            <li><Link href="/download" className="hover:text-white">{t.links.download}</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-medium text-white">{t.more}</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/about" className="hover:text-white">{t.links.about}</Link></li>
            <li><Link href="/privacy" className="hover:text-white">{t.links.privacy}</Link></li>
            <li><Link href="/terms" className="hover:text-white">{t.links.terms}</Link></li>
            <li><Link href="/feedback" className="hover:text-white">{t.links.feedback}</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/60">© 2026 SnapPick</div>
    </footer>
  );
}
