// @vitest-environment node
import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'
import { config, middleware } from './middleware'

const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
const GPTBOT = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot'

const request = (url: string, { host = new URL(url).host, userAgent = BROWSER }: { host?: string; userAgent?: string | null } = {}) => {
  const headers: Record<string, string> = { host }
  if (userAgent !== null) headers['user-agent'] = userAgent
  return new NextRequest(url, { headers })
}

/** Whether the middleware let the request through to the page, route or file. */
const passedThrough = (res: Response) => res.headers.get('x-middleware-next') === '1'

async function expectTiny(res: Response, status: number) {
  expect(res.status).toBe(status)
  expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8')
  expect((await res.text()).length).toBeLessThan(20) // instead of the 43 KB 404 page
}

describe('middleware: www → apex redirect', () => {
  it('permanently redirects www to the apex domain over https, keeping path and query', async () => {
    const res = await middleware(request('https://www.coursecorrect.fyi/search?q=sql&x=1'))
    expect(res.status).toBe(301)
    expect(res.headers.get('location')).toBe('https://coursecorrect.fyi/search?q=sql&x=1')
  })

  it('redirects the bare www root', async () => {
    const res = await middleware(request('https://www.coursecorrect.fyi/'))
    expect(res.headers.get('location')).toBe('https://coursecorrect.fyi/')
  })

  it('keeps http for www.localhost during local development', async () => {
    const res = await middleware(request('http://www.localhost:3001/learn/a/b'))
    expect(res.status).toBe(301)
    expect(res.headers.get('location')).toBe('http://localhost:3001/learn/a/b')
  })

  it('lets apex-domain requests through untouched', async () => {
    const res = await middleware(request('https://coursecorrect.fyi/search?q=sql'))
    expect(res.headers.get('location')).toBeNull()
    expect(passedThrough(res)).toBe(true)
  })

  it('lets requests without a Host header through', async () => {
    const res = await middleware(new NextRequest('https://coursecorrect.fyi/', { headers: { 'user-agent': BROWSER } }))
    expect(passedThrough(res)).toBe(true)
  })
})

// ── Probes (docs/backlog.md → T5) ───────────────────────────────────────────────

describe('middleware: probes for files this site does not have', () => {
  it.each([
    '/wp-login.php',
    '/wp-admin/setup-config.php',
    '/wp-content/plugins/revslider/temp/update_extract/x.php',
    '/wp-includes/wlwmanifest.xml',
    '/xmlrpc.php',
    '/index.php',
    '/admin/config.php',
    '/cgi-bin/luci',
    '/phpmyadmin/index.php',
    '/vendor/phpunit/phpunit/src/Util/PHP/eval-stdin.php',
    '/.env',
    '/.git/config',
    '/.aws/credentials',
    '/.DS_Store',
    '/backup.sql',
    '/site.tar.gz',
    '/config.bak',
    '/%2Eenv', // encoded dot
    '/WP-LOGIN.PHP', // case
  ])('answers %s with a tiny 404', async path => {
    await expectTiny(await middleware(request(`https://coursecorrect.fyi${path}`)), 404)
  })

  it.each(['/bg-video.mp4', '/search-a-topic.mp4', '/real-outcomes.mp4', '/overthinking-it.mp4'])(
    'answers the removed video %s with a tiny 410 Gone (crawlers drop it for good)',
    async path => {
      await expectTiny(await middleware(request(`https://coursecorrect.fyi${path}`)), 410)
    },
  )

  it('refuses XML-RPC on the blog (brute-force target, nothing uses it: D4)', async () => {
    await expectTiny(await middleware(request('https://coursecorrect.fyi/blog/xmlrpc.php')), 403)
    await expectTiny(await middleware(request('https://coursecorrect.fyi/blog//XMLRPC.php')), 403)
  })

  it.each(['/blog/.env', '/blog/wp-config.php.bak', '/blog/.git/config', '/blog/debug.log', '/blog/dump.sql'])(
    'answers %s with a tiny 404 without asking WordPress',
    async path => {
      await expectTiny(await middleware(request(`https://coursecorrect.fyi${path}`)), 404)
    },
  )

  it.each([
    '/blog',
    '/blog/',
    '/blog/my-post/',
    '/blog/wp-login.php', // admins still log in through the proxy (A3)
    '/blog/wp-admin/',
    '/blog/wp-admin/admin-ajax.php',
    '/blog/wp-comments-post.php',
    '/blog/wp-content/uploads/2026/01/photo.png',
    '/blog/wp-content/uploads/2026/01/starter-kit.zip', // downloads offered in posts
    '/blog/feed/',
  ])('passes the blog path %s through to the proxy', async path => {
    expect(passedThrough(await middleware(request(`https://coursecorrect.fyi${path}`)))).toBe(true)
  })

  it.each([
    '/',
    '/search',
    '/learn/intro-to-python/0b0e8f5a-6f1c-4a39-9f57-3d6f2b6b1c1a',
    '/subjects/.net', // subject slugs come from data and may contain dots
    '/subjects/shell.sh',
    '/media/search-a-topic.v2.mp4',
    '/images/og-image-light.jpg',
    '/robots.txt',
    '/sitemap.xml',
    '/sitemap/subjects.xml',
    '/.well-known/security.txt',
    '/course/some-course/123', // legacy redirect in next.config.ts
  ])('passes %s through', async path => {
    expect(passedThrough(await middleware(request(`https://coursecorrect.fyi${path}`)))).toBe(true)
  })
})

// ── Crawlers and clients (docs/backlog.md → T6; classification: src/lib/bots.test.ts) ──

describe('middleware: crawlers and clients', () => {
  it('refuses a blocked crawler with a tiny 403', async () => {
    await expectTiny(await middleware(request('https://coursecorrect.fyi/learn/a/b', { userAgent: GPTBOT })), 403)
  })

  it('refuses requests without a user agent', async () => {
    await expectTiny(await middleware(request('https://coursecorrect.fyi/', { userAgent: null })), 403)
  })

  it('refuses blocked crawlers everywhere, including the blog and the videos', async () => {
    for (const path of ['/', '/blog/my-post/', '/media/search-a-topic.v2.mp4', '/sitemap.xml']) {
      expect((await middleware(request(`https://coursecorrect.fyi${path}`, { userAgent: GPTBOT }))).status, path).toBe(403)
    }
  })

  it('lets every client read robots.txt (that is where well-behaved crawlers learn to stay away)', async () => {
    for (const userAgent of [GPTBOT, null, 'python-requests/2.32.3']) {
      expect(passedThrough(await middleware(request('https://coursecorrect.fyi/robots.txt', { userAgent })))).toBe(true)
    }
  })

  it('serves allowed crawlers', async () => {
    expect(passedThrough(await middleware(request('https://coursecorrect.fyi/learn/a/b', { userAgent: GOOGLEBOT })))).toBe(true)
  })

  it('refuses a blocked crawler on www without redirecting it first', async () => {
    const res = await middleware(request('https://www.coursecorrect.fyi/', { userAgent: GPTBOT }))
    expect(res.status).toBe(403)
  })

  it('answers probes first, whoever sends them', async () => {
    await expectTiny(await middleware(request('https://coursecorrect.fyi/.env', { userAgent: GOOGLEBOT })), 404)
  })
})

describe('middleware matcher', () => {
  // Next compiles the matcher into a regular expression anchored on the pathname.
  const matcher = new RegExp(`^${config.matcher[0]}$`)

  it.each([
    '/', '/search', '/learn/python/123', '/blog/post', '/blog/xmlrpc.php', '/sitemap.xml', '/robots.txt',
    '/media/search-a-topic.v2.mp4', '/bg-video.mp4', '/.env', '/wp-login.php',
  ])('runs for %s', path => {
    expect(matcher.test(path)).toBe(true)
  })

  it.each(['/api/auth/session', '/_next/static/chunk.js', '/_next/image', '/favicon.ico'])(
    'skips %s',
    path => {
      expect(matcher.test(path)).toBe(false)
    },
  )
})
