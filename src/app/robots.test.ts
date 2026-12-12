// @vitest-environment node
import { resolveRobots } from 'next/dist/build/webpack/loaders/metadata/resolve-route-data'
import { describe, expect, it } from 'vitest'
import { SITE_URL } from '@/config/siteConfig'
import { ALLOWED_CRAWLERS, BLOCKED_CRAWLERS, BLOCKED_ROBOTS_ONLY_TOKENS } from '@/lib/bots'
import robots from './robots'

// robots.txt as Next.js serves it, read the way crawlers read it (RFC 9309). docs/backlog.md → T4.

const robotsTxt = resolveRobots(robots())

/** The rule groups of a robots.txt: user agents (lower case) and their allow/disallow lines. */
function parse(text: string) {
  const groups: Array<{ agents: string[]; rules: Array<{ allow: boolean; path: string }> }> = []
  let current: (typeof groups)[number] | undefined
  for (const line of text.split('\n').map(l => l.replace(/#.*/, '').trim()).filter(Boolean)) {
    const [field, ...rest] = line.split(':')
    const key = field.trim().toLowerCase()
    const value = rest.join(':').trim()
    if (key === 'user-agent') {
      if (!current || current.rules.length > 0) groups.push((current = { agents: [], rules: [] }))
      current.agents.push(value.toLowerCase())
    } else if ((key === 'allow' || key === 'disallow') && current) {
      current.rules.push({ allow: key === 'allow', path: value })
    }
  }
  return groups
}

/** Whether a crawler (by its robots.txt token) may fetch a path: its own group, else "*"; longest match wins. */
function mayCrawl(token: string, path: string) {
  const groups = parse(robotsTxt)
  const group = groups.find(g => g.agents.includes(token.toLowerCase())) ?? groups.find(g => g.agents.includes('*'))
  const matches = (group?.rules ?? []).filter(r => r.path !== '' && path.startsWith(r.path))
  if (matches.length === 0) return true
  const longest = Math.max(...matches.map(r => r.path.length))
  return matches.some(r => r.path.length === longest && r.allow) // on a tie, allow wins
}

const ALLOWED = Object.values(ALLOWED_CRAWLERS).flat() as string[]
const BLOCKED = [...Object.values(BLOCKED_CRAWLERS).flat(), ...BLOCKED_ROBOTS_ONLY_TOKENS] as string[]

describe('robots.txt', () => {
  it.each(['/', '/search?q=python', '/learn/python-basics/123', '/subjects/data-science', '/blog/some-post/', '/about-us'])(
    'lets search engines, link previews and AI search crawl %s',
    path => {
      expect(ALLOWED.filter(token => !mayCrawl(token, path))).toEqual([])
      expect(mayCrawl('SomeNewSearchEngine', path)).toBe(true)
    },
  )

  it.each(['/saved', '/api/auth/session', '/admin/', '/media/search-a-topic.v2.mp4'])('keeps every crawler out of %s', path => {
    expect([...ALLOWED, 'SomeNewSearchEngine'].filter(token => mayCrawl(token, path))).toEqual([])
  })

  it('tells AI-training and SEO crawlers to stay away from everything', () => {
    for (const path of ['/', '/learn/python-basics/123', '/blog/some-post/']) {
      expect(BLOCKED.filter(token => mayCrawl(token, path)), path).toEqual([])
    }
  })

  it('keeps the AI-training opt-outs separate from the search crawlers of the same companies', () => {
    expect(mayCrawl('Google-Extended', '/')).toBe(false)
    expect(mayCrawl('Googlebot', '/')).toBe(true)
    expect(mayCrawl('Applebot-Extended', '/')).toBe(false)
    expect(mayCrawl('Applebot', '/')).toBe(true)
    expect(mayCrawl('GPTBot', '/')).toBe(false)
    expect(mayCrawl('OAI-SearchBot', '/')).toBe(true)
  })

  it('points crawlers at the sitemap index on the canonical domain', () => {
    expect(robots().sitemap).toBe(`${SITE_URL}/sitemap.xml`)
    expect(robotsTxt).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`)
  })
})
