import type { MetadataRoute } from 'next';
import { PAGES, SITE } from '@/lib/seo';

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({ url: `${SITE.url}${p.path}`, changeFrequency: p.changeFrequency, priority: p.priority }));
}
