import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { classifyUserAgent } from '@/lib/bots';
import { probeResponse, tinyResponse } from '@/lib/probes';

/**
 * Runs before every page, route handler and public/ file (see `config.matcher`). In order:
 * 1. probes for files this site doesn't have (vulnerability scanners, removed videos) get a tiny answer instead of
 *    the full 404 page (43 KB) or a trip to WordPress (docs/backlog.md → T5);
 * 2. crawlers and clients we don't serve get a tiny 403 (src/lib/bots.ts; T6). robots.txt stays readable to all;
 * 3. www → apex redirect.
 */

export async function middleware(request: NextRequest) {
  const probe = probeResponse(request.nextUrl.pathname);
  if (probe) return probe;

  if (request.nextUrl.pathname !== '/robots.txt' && classifyUserAgent(request.headers.get('user-agent')).action === 'block') {
    return tinyResponse(403, 'Forbidden');
  }

  const hostname = request.headers.get('host') || '';

  // Redirect www to non-www (e.g., www.coursecorrect.fyi → coursecorrect.fyi)
  if (hostname.startsWith('www.')) {
    const nonWwwHost = hostname.replace(/^www\./, '');
    const isLocalhost = hostname.includes('localhost') || hostname.includes('127.0.0.1');
    const protocol = isLocalhost ? 'http' : 'https';
    const pathname = request.nextUrl.pathname;

    const redirectUrl = new URL(`${protocol}://${nonWwwHost}${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(redirectUrl, 301);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};
