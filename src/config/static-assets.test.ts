// @vitest-environment node
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match'
import { describe, expect, it } from 'vitest'
import { metadata } from '@/app/layout'
import { IMMUTABLE_CACHE, nextConfig, STATIC_FILE_CACHE } from '../../next.config'

// Files in public/ and how browsers may cache them (next.config.ts → headers(); docs/backlog.md → T3).

const PUBLIC_DIR = join(process.cwd(), 'public')

function filesIn(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? filesIn(join(dir, entry.name)) : [join(dir, entry.name)],
  )
}

/** URL paths of every file in public/, e.g. "/media/search-a-topic.v2.mp4". */
const publicPaths = filesIn(PUBLIC_DIR).map(file => `/${relative(PUBLIC_DIR, file).split('\\').join('/')}`)

/** The Cache-Control that next.config.ts's headers() gives a path (undefined: Next's default), matched like Next. */
async function cacheControlFor(path: string): Promise<string | undefined> {
  let value: string | undefined
  for (const rule of await nextConfig.headers!()) {
    if (getPathMatch(rule.source, { strict: true, removeUnnamedParams: true })(path) === false) continue
    // Like Next: every matching rule applies in order, so a later one overrides an earlier one.
    value = rule.headers.find(h => h.key.toLowerCase() === 'cache-control')?.value ?? value
  }
  return value
}

/**
 * Every file published in public/media/, with its SHA-256. Files there are cached as immutable for a year, so a
 * published file must never change: browsers that have it would keep the old content. To replace a clip, encode it
 * under the next version number (scripts/encode-video.sh), point the page at it, delete the old files and update
 * this list (`sha256sum public/media/*`). See docs/video-optimization.md.
 */
const PUBLISHED_MEDIA: Record<string, string> = {
  'overthinking-it.v2.mp4': 'e6094ebb81b35081c3cba6485231a1d18cfd4c081714ec5ce3da29d24ce7c901',
  'overthinking-it.v2.webp': 'a2e1e90052c247a145220a477fec3690ed680f2686b487e1034562fb2291c64e',
  'real-outcomes.v2.mp4': '7698012416661f632d71f1c029ba6d592e8a24aa3c83b46a24e58c09414b5921',
  'real-outcomes.v2.webp': 'f2f32a63079f567a51980dd5984d26e672d93a13c8e2aa3a10f78446b8d46cff',
  'search-a-topic.v2.mp4': 'e628b81ef396742b4a904478f69cb21c384844f674cb24214fd44ab97b45b98a',
  'search-a-topic.v2.webp': '7fdc77eff5ae2174d516d9510c5a23f1ffabbb529e8156424cbc0a0092a392d2',
}

describe('public/media: immutable files', () => {
  const mediaFiles = readdirSync(join(PUBLIC_DIR, 'media')).sort()

  it('have versioned names (<name>.v<N>.<ext>)', () => {
    expect(mediaFiles.filter(name => !/^[a-z0-9-]+\.v\d+\.(mp4|webp)$/.test(name))).toEqual([])
  })

  it('are exactly the published files, unchanged (replace a clip with a new version, never in place)', () => {
    const actual = Object.fromEntries(
      mediaFiles.map(name => [name, createHash('sha256').update(readFileSync(join(PUBLIC_DIR, 'media', name))).digest('hex')]),
    )
    expect(actual).toEqual(PUBLISHED_MEDIA)
  })
})

describe('Cache-Control for public/ files', () => {
  it('finds the files (sanity check of the walk)', () => {
    expect(publicPaths).toEqual(expect.arrayContaining(['/favicon.ico', '/media/search-a-topic.v2.mp4', '/images/og-image-light.jpg']))
  })

  it('lets browsers keep /media/ files for a year without asking', async () => {
    expect(IMMUTABLE_CACHE).toBe('public, max-age=31536000, immutable')
    for (const path of publicPaths.filter(p => p.startsWith('/media/'))) {
      expect(await cacheControlFor(path), path).toBe(IMMUTABLE_CACHE)
    }
  })

  it('caches every other file for a while, but never as immutable (they keep their names when replaced)', async () => {
    expect(STATIC_FILE_CACHE).toMatch(/^public, max-age=[1-9]\d*, stale-while-revalidate=\d+$/)
    const others = publicPaths.filter(p => !p.startsWith('/media/'))
    expect(others.length).toBeGreaterThan(10)
    for (const path of others) {
      // Next's default for public/ files is `public, max-age=0`: a missing rule means a request on every visit.
      expect(await cacheControlFor(path), path).toBe(STATIC_FILE_CACHE)
    }
  })

  it.each([
    '/',
    '/search',
    '/learn/python-basics/123',
    '/robots.txt',
    '/sitemap.xml',
    '/sitemap/subjects.xml',
    '/api/auth/session',
    '/blog/',
    '/blog/wp-content/uploads/2026/01/photo.png', // the blog proxy forwards WordPress's own caching headers
    '/_next/static/chunks/app.js',
  ])('leaves %s alone', async path => {
    expect(await cacheControlFor(path)).toBeUndefined()
  })
})

describe('files the root layout links to', () => {
  it('exist in public/ (a broken icon link costs a full 404 page on every request for it)', () => {
    const icons = metadata.icons as { icon: string; apple: string }
    const og = metadata.openGraph?.images as Array<{ url: string }>
    const twitter = metadata.twitter?.images as string[]
    const linked = [icons.icon, icons.apple, ...og.map(i => i.url), ...twitter]
    expect(linked.length).toBe(4)
    expect(linked.filter(path => !existsSync(join(PUBLIC_DIR, path)))).toEqual([])
  })
})
