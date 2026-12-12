import type { MetadataRoute } from 'next';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.kilopay.co.ke';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return ['/', '/signup', '/login', '/terms', '/privacy', '/delete-account'].map((p) => ({
    url: `${SITE}${p}`,
    lastModified: now,
    changeFrequency: p === '/' ? 'weekly' : 'monthly',
    priority: p === '/' ? 1 : 0.5,
  }));
}
