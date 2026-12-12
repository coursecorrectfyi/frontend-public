import type { MetadataRoute } from 'next'
import { BLOCKED_CRAWLERS, BLOCKED_ROBOTS_ONLY_TOKENS } from '@/lib/bots'

/**
 * robots.txt. Crawlers we don't want (AI training, SEO/marketing, search without visitors: src/lib/bots.ts) get their own group that
 * disallows everything; well-behaved ones stop here. The middleware refuses them anyway, except for this file.
 * Everyone else (search engines, link previews, AI search) may crawl the site, except private pages, the API and
 * /media/ (demo clips: nothing to index, and each download is paid egress). docs/backlog.md → T4.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: [...Object.values(BLOCKED_CRAWLERS).flat(), ...BLOCKED_ROBOTS_ONLY_TOKENS],
        disallow: '/',
      },
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/saved', '/api/', '/media/'],
      },
    ],
    sitemap: 'https://coursecorrect.fyi/sitemap.xml',
  }
}
