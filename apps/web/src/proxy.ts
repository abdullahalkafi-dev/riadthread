import { NextResponse, type NextRequest } from 'next/server';

/**
 * Two jobs.
 *
 * 1. Dashboard responses are private: never stored by shared caches and never indexed.
 *    It deliberately does NOT redirect people without a session cookie. The access
 *    cookie lives only 15 minutes and the refresh cookie is scoped to /api/v1/auth,
 *    so a missing access cookie does not mean "signed out". The API is the only
 *    real check; the dashboard shell asks it and sends visitors to /admin/login.
 *
 * 2. Keeps the dashboard on its own address. ADMIN_HOSTS lists the dashboard hostnames
 *    (e.g. "admin.riadthreads.com,admin-staging.riadthreads.com"). On those hosts only the
 *    dashboard is served; on every other host /admin answers 404, so the dashboard is not
 *    reachable from the public site. When ADMIN_HOSTS is empty (local development) nothing
 *    changes: the dashboard lives at /admin on the same address.
 */
const adminHosts = (process.env.ADMIN_HOSTS ?? '')
  .split(',')
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdminPath = pathname === '/admin' || pathname.startsWith('/admin/');

  if (adminHosts.length > 0) {
    const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '')
      .split(',')
      .map((h) => h.trim())[0]!
      .toLowerCase()
      .replace(/:\d+$/, '');
    const onAdminHost = adminHosts.includes(host);

    if (onAdminHost && !isAdminPath) {
      // Behind the proxy this server does not know its public address, so take it from the
      // forwarded headers (Caddy always sets them).
      const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'https';
      const publicHost = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? host;
      return NextResponse.redirect(new URL('/admin', `${proto}://${publicHost}`));
    }
    if (!onAdminHost && isAdminPath) {
      // A path that does not exist, so the visitor gets the normal 404 page.
      return NextResponse.rewrite(new URL('/not-found-admin-hidden', request.url), { status: 404 });
    }
  }

  const response = NextResponse.next();
  if (isAdminPath) {
    response.headers.set('Cache-Control', 'private, no-store');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return response;
}

// Everything except the API, media, build assets and files with an extension.
// (The API and media are never matched, so uploads are never buffered here.)
export const config = { matcher: ['/((?!api/|_next/|media/|brand/|.*\\..*).*)'] };
