import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * The browser only ever talks to this origin. /api goes to the Express API and
 * /media to the public storage bucket, so cookies are same-site and no CORS is needed.
 */
const apiUrl = process.env.API_URL ?? 'http://localhost:4000';
const mediaUrl = process.env.MEDIA_ORIGIN ?? 'http://localhost:8333/riad-public';

// The Docker image sets BUILD_STANDALONE=true. API_URL and MEDIA_ORIGIN are fixed there to the
// container names (riad-api, riad-seaweed), which resolve inside each environment's own network,
// so the same image runs staging and production.
const standalone = process.env.BUILD_STANDALONE === 'true';

const config: NextConfig = {
  ...(standalone ? { output: 'standalone' as const, outputFileTracingRoot: path.join(process.cwd(), '../..') } : {}),
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@riad/shared'],
  images: { unoptimized: true },
  // Uploads pass through the /api rewrite. Next cuts those bodies off at 10 MB unless told otherwise,
  // and the largest allowed upload is a 150 MB video.
  experimental: { proxyClientMaxBodySize: '200mb' },
  // Files in /public carry no version in their name, so a visitor keeps them for a week and
  // checks again after that, instead of asking the server on every visit.
  async headers() {
    const week = 'public, max-age=604800, stale-while-revalidate=86400';
    return [
      { source: '/brand/:path*', headers: [{ key: 'Cache-Control', value: week }] },
      { source: '/home/:path*', headers: [{ key: 'Cache-Control', value: week }] },
    ];
  },
  // Addresses of the old shop that search engines still remember.
  async redirects() {
    const moved = [
      ['/about-us', '/about'],
      ['/contact-us', '/contact'],
      ['/faqs', '/faq'],
      ['/privacy-policy', '/privacy'],
      ['/refund_returns', '/faq'],
      ['/home', '/'],
      ['/shop', '/collections'],
      ['/shop/:path*', '/collections'],
      ['/product/:path*', '/collections'],
      ['/product-category/:path*', '/collections'],
      ['/cart', '/enquiry'],
      ['/checkout', '/enquiry'],
      ['/my-account', '/contact'],
    ] as const;
    return moved.map(([source, destination]) => ({ source, destination, permanent: true }));
  },
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${apiUrl}/api/:path*` },
      { source: '/media/:path*', destination: `${mediaUrl}/:path*` },
    ];
  },
};

export default config;
