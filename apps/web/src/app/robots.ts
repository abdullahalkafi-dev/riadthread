import type { MetadataRoute } from 'next';
import { serverEnv } from '@/lib/env';

// Read NOINDEX when asked, not when the image is built: the same image runs staging and production.
export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  // A staging address must stay out of search results entirely.
  if (serverEnv.noindex) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/'] },
    sitemap: `${serverEnv.siteUrl}/sitemap.xml`,
    host: serverEnv.siteUrl,
  };
}
