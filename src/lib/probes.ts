import { NextResponse } from 'next/server';

/**
 * Requests that can only be probes or leftovers: vulnerability scanners looking for WordPress/PHP files, config and
 * backup files outside the blog, and the removed demo videos. The middleware answers them with a few bytes instead of
 * the full 404 page (43 KB) or a round trip to WordPress. docs/backlog.md → T5. Edge runtime: no Node.js APIs.
 */

/** Demo videos that were removed or replaced (T1, T2): gone for good, so crawlers can drop them. */
export const REMOVED_PATHS = new Set(['/bg-video.mp4', '/search-a-topic.mp4', '/real-outcomes.mp4', '/overthinking-it.mp4']);

/** Paths (lower case) under which scanners look for WordPress or PHP outside the blog. This site is Next.js. */
const PROBE_PREFIXES = ['/wp-', '/xmlrpc', '/cgi-bin', '/phpmyadmin', '/pma/', '/vendor/', '/wordpress', '/wp/'];

/** Extensions we never serve, outside /blog. */
const PROBE_EXTENSIONS = /\.(?:php\d?|phtml|asp|aspx|jsp|cgi|pl|sql|bak|old|orig|save|swp|env|ini|log|sh|conf|dist|tar|gz|tgz|zip|rar|7z)$/;
/**
 * Extensions we never serve anywhere, including the blog: config, dump and backup files. (WordPress does serve .php
 * there, and posts may offer .zip or .tar.gz downloads, so those stay allowed under /blog.)
 */
const BACKUP_EXTENSIONS = /\.(?:sql|bak|old|orig|save|swp|env|ini|log|sh|conf|dist)$/;

export function tinyResponse(status: number, body: string) {
  return new NextResponse(`${body}\n`, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

/**
 * The path as matched: decoded (so `/%2Eenv` is seen as `/.env`), lower case, repeated slashes collapsed
 * (`/blog//xmlrpc.php`); undefined if malformed.
 */
function decodedPath(pathname: string): string | undefined {
  try {
    return decodeURIComponent(pathname).toLowerCase().replace(/\/{2,}/g, '/');
  } catch {
    return undefined; // let Next.js answer malformed paths as it always has
  }
}

/** App routes with slugs from data (a subject slug could contain a dot): never treated as probes. */
const APP_ROUTE_PREFIXES = ['/learn/', '/subjects/'];

/** A tiny response for requests that can only be probes or leftovers, or undefined to carry on. */
export function probeResponse(pathname: string): NextResponse | undefined {
  if (REMOVED_PATHS.has(pathname)) return tinyResponse(410, 'Gone');

  const path = decodedPath(pathname);
  if (path === undefined || APP_ROUTE_PREFIXES.some(prefix => path.startsWith(prefix))) return undefined;

  // Hidden files and directories (/.env, /.git/config, /blog/.htaccess), except /.well-known/ (RFC 8615).
  const hidden = path.split('/').some(segment => segment.startsWith('.') && segment !== '.well-known');

  if (path === '/blog' || path.startsWith('/blog/')) {
    // Nothing we know of uses XML-RPC (D4); it is a favourite brute-force target. Log-in pages stay (A3).
    if (path === '/blog/xmlrpc.php') return tinyResponse(403, 'Forbidden');
    if (hidden || BACKUP_EXTENSIONS.test(path)) return tinyResponse(404, 'Not found');
    return undefined;
  }

  if (hidden || PROBE_EXTENSIONS.test(path) || PROBE_PREFIXES.some(prefix => path.startsWith(prefix))) {
    return tinyResponse(404, 'Not found');
  }
  return undefined;
}
