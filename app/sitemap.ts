import type { MetadataRoute } from 'next';

function getSiteUrl() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!configured) return undefined;
  return configured.startsWith('http') ? configured : `https://${configured}`;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  if (!siteUrl) return [];
  const now = new Date();
  return [
    { url: new URL('/', siteUrl).toString(), lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: new URL('/marketplace', siteUrl).toString(), lastModified: now, changeFrequency: 'daily', priority: 0.9 },
  ];
}
