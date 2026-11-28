/** Site-wide search and sharing details. The address comes from NEXT_PUBLIC_SITE_URL (the domain is not bought yet). */
export const SITE = {
  name: 'SnapPick',
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3002').replace(/\/$/, ''),
  description:
    'SnapPick is a free Android app for Perak, Malaysia: snap your rubbish to see what can be recycled, get quick preparation tips and book a pickup from collectors nearby. Your address stays private.',
  keywords: ['recycling Perak', 'recycling app Malaysia', 'waste sorting app', 'recyclables pickup Ipoh', 'kitar semula Perak', 'SnapPick'],
  ogImage: '/og/snappick.jpg',
} as const;

/** Public pages, for the sitemap. */
export const PAGES: { path: string; priority: number; changeFrequency: 'daily' | 'weekly' | 'monthly' }[] = [
  { path: '/', priority: 1, changeFrequency: 'weekly' },
  { path: '/dashboard', priority: 0.8, changeFrequency: 'daily' },
  { path: '/download', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/about', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/privacy', priority: 0.4, changeFrequency: 'monthly' },
  { path: '/terms', priority: 0.3, changeFrequency: 'monthly' },
];
