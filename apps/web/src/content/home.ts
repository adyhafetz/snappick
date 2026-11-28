import type { Lang } from '@/i18n/core';

/** Home page copy. Each title line is a list of [text, highlighted] parts. The film itself is in English. */
export const HOME: Record<
  Lang,
  {
    hero: { title: [string, boolean?][][]; lead: string; download: string; watch: string; phoneAlt: string };
    why: { eyebrow: string; title: string; stats: { value: string; text: string }[] };
    how: { eyebrow: string; title: string; filmTitle: string };
    who: { eyebrow: string; title: string; cards: { who: string; quote: string; points: string[] }[] };
    dash: { eyebrow: string; title: string; open: string; kpis: [string, string, string] };
    news: { eyebrow: string; title: string; categories: Record<string, string> };
    faqTitle: string;
    cta: { title: string; download: string; dashboard: string };
  }
> = {
  en: {
    hero: {
      title: [[['You '], ['Snap', true], [' It,']], [['Your Neighbours']], [['Pick', true], [' It']]],
      lead: 'One photo tells you what’s recyclable. One tap gets it collected from your door. Free on Android, across all 12 districts of Perak.',
      download: 'Download the app',
      watch: 'Watch how it works',
      phoneAlt: 'The SnapPick home screen: Scan Waste, Ask SnapBot, your impact and recent activity',
    },
    why: {
      eyebrow: 'Why SnapPick',
      title: 'Not sure which bin? You are not alone.',
      stats: [
        { value: '54%', text: 'of Perak households put an item in the general bin when they are not sure where it goes.' },
        { value: '82.5%', text: 'of Malaysia’s household waste ends up in landfill.' },
      ],
    },
    how: { eyebrow: 'How it works', title: 'Sort it, book it, done.', filmTitle: 'SnapPick: you snap it, your neighbours pick it' },
    who: {
      eyebrow: 'Who it’s for',
      title: 'You leave it out. A neighbour picks it up.',
      cards: [
        { who: 'For residents', quote: 'I want to recycle. I just don’t have the time.', points: ['Know what’s recyclable', 'Collected from your door', 'Address kept private'] },
        { who: 'For collectors', quote: 'I see value where others see rubbish.', points: ['Live map of pickups nearby', 'Claim up to three jobs', 'Build your rating'] },
      ],
    },
    dash: { eyebrow: 'Community dashboard', title: 'See how Perak is choosing to recycle.', open: 'Open the dashboard', kpis: ['Pickups completed', 'Households', 'Districts active'] },
    news: { eyebrow: 'News', title: 'Latest recycling news in Perak', categories: {} },
    faqTitle: 'Questions',
    cta: { title: 'Keep Perak clean, one snap at a time.', download: 'Download the app', dashboard: 'See the dashboard' },
  },
  ms: {
    hero: {
      title: [[['Anda '], ['Snap', true], [',']], [['Jiran Anda']], [['Kutip', true]]],
      lead: 'Satu foto memberitahu anda apa yang boleh dikitar semula. Satu sentuhan, ia dikutip dari depan rumah. Percuma di Android, di semua 12 daerah di Perak.',
      download: 'Muat turun aplikasi',
      watch: 'Lihat cara ia berfungsi',
      phoneAlt: 'Skrin utama SnapPick: Imbas Sisa, Tanya SnapBot, impak anda dan aktiviti terkini',
    },
    why: {
      eyebrow: 'Mengapa SnapPick',
      title: 'Tak pasti tong yang mana? Anda tidak keseorangan.',
      stats: [
        { value: '54%', text: 'isi rumah di Perak membuang item ke dalam tong sisa am apabila tidak pasti ke mana ia patut pergi.' },
        { value: '82.5%', text: 'sisa isi rumah Malaysia berakhir di tapak pelupusan.' },
      ],
    },
    how: { eyebrow: 'Cara ia berfungsi', title: 'Asingkan, tempah, selesai.', filmTitle: 'SnapPick: anda snap, jiran anda kutip' },
    who: {
      eyebrow: 'Untuk siapa',
      title: 'Anda letakkan di luar. Jiran anda kutip.',
      cards: [
        { who: 'Untuk penduduk', quote: 'Saya mahu kitar semula. Saya cuma tiada masa.', points: ['Tahu apa yang boleh dikitar semula', 'Dikutip dari depan rumah', 'Alamat kekal sulit'] },
        { who: 'Untuk pengutip', quote: 'Saya nampak nilai pada apa yang orang lain anggap sampah.', points: ['Peta langsung kutipan berdekatan', 'Tuntut sehingga tiga kerja', 'Bina penilaian anda'] },
      ],
    },
    dash: { eyebrow: 'Papan pemuka komuniti', title: 'Lihat bagaimana Perak memilih untuk kitar semula.', open: 'Buka papan pemuka', kpis: ['Kutipan selesai', 'Isi rumah', 'Daerah aktif'] },
    news: { eyebrow: 'Berita', title: 'Berita kitar semula terkini di Perak', categories: { 'Community Recycling': 'Kitar Semula Komuniti', 'Hazardous Waste': 'Sisa Berbahaya', 'Textile Waste': 'Sisa Tekstil' } },
    faqTitle: 'Soalan lazim',
    cta: { title: 'Jaga kebersihan Perak, satu snap demi satu.', download: 'Muat turun aplikasi', dashboard: 'Lihat papan pemuka' },
  },
};
