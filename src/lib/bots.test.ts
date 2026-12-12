// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { ALLOWED_CRAWLERS, BLOCKED_CRAWLERS, BLOCKED_ROBOTS_ONLY_TOKENS, classifyUserAgent, SCRIPTED_CLIENTS } from './bots'

// Which clients the middleware serves (docs/backlog.md → D2, D3, A5, T6). User agents as the clients send them.

const BROWSERS = {
  'Chrome on Windows': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Safari on iPhone': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  'Firefox on Linux': 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
  'Edge': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  'Samsung Internet': 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  // "CUBOT" contains "bot": a phone, not a crawler.
  'Chrome on a CUBOT phone': 'Mozilla/5.0 (Linux; Android 10; CUBOT X30 Build/QP1A.190711.020) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.230 Mobile Safari/537.36',
  'Facebook in-app browser': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0.0.38.108;FBBV/620574393]',
  // Hand checks (A5, docs/deployment-gcp.md → "Verify").
  'curl': 'curl/8.5.0',
  'Wget': 'Wget/1.21.4',
}

const ALLOWED_BOTS = {
  'Googlebot (smartphone)': 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.69 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  'Googlebot (desktop)': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  'Googlebot-Image': 'Googlebot-Image/1.0',
  'Google-InspectionTool': 'Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)',
  'AdsBot-Google-Mobile': 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.2 Mobile/15E148 Safari/604.1 (compatible; AdsBot-Google-Mobile; +http://www.google.com/mobile/adsbot.html)',
  'bingbot': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36',
  'DuckDuckBot': 'DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)',
  'Applebot': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)',
  'YandexBot': 'Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)',
  'Baiduspider': 'Mozilla/5.0 (compatible; Baiduspider/2.0; +http://www.baidu.com/search/spider.html)',
  'Sogou': 'Sogou web spider/4.0(+http://www.sogou.com/docs/help/webmasters.htm#07)',
  'Facebook link preview': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  'meta-externalfetcher': 'meta-externalfetcher/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)',
  'Twitterbot': 'Twitterbot/1.0',
  'LinkedInBot': 'LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)',
  'Slackbot': 'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)',
  'Discordbot': 'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
  'WhatsApp': 'WhatsApp/2.23.20.0 A',
  'TelegramBot': 'TelegramBot (like TwitterBot)',
  'Bluesky': 'Mozilla/5.0 (compatible; Bluesky Cardyb/1.1; +mailto:support@bsky.app)',
  'Mastodon link preview': 'Mastodon/4.3.1 (http.rb/5.2.0; +https://mastodon.social/) Bot',
  'OAI-SearchBot': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot',
  'ChatGPT-User': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
  'PerplexityBot': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
  'Perplexity-User': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)',
  'Claude-SearchBot': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +Claude-SearchBot@anthropic.com)',
  'Claude-User': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)',
  'Lighthouse / PageSpeed Insights': 'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse',
  'Cloud Monitoring uptime check': 'GoogleStackdriverMonitoring-UptimeChecks(https://cloud.google.com/monitoring)',
}

const BLOCKED = {
  'GPTBot': ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot', 'blocked crawler'],
  'ClaudeBot': ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)', 'blocked crawler'],
  'CCBot': ['CCBot/2.0 (https://commoncrawl.org/faq/)', 'blocked crawler'],
  'Bytespider': ['Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)', 'blocked crawler'],
  'Amazonbot': ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36 (Amazonbot/0.1; +https://developer.amazon.com/support/amazonbot)', 'blocked crawler'],
  'meta-externalagent': ['meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)', 'blocked crawler'],
  'anthropic-ai': ['anthropic-ai', 'blocked crawler'],
  'cohere-ai': ['cohere-ai', 'blocked crawler'],
  'AhrefsBot': ['Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)', 'blocked crawler'],
  'SemrushBot': ['Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)', 'blocked crawler'],
  'MJ12bot': ['Mozilla/5.0 (compatible; MJ12bot/v1.4.8; http://mj12bot.com/)', 'blocked crawler'],
  'DotBot': ['Mozilla/5.0 (compatible; DotBot/1.2; +https://opensiteexplorer.org/dotbot; help@moz.com)', 'blocked crawler'],
  'DataForSeoBot': ['Mozilla/5.0 (compatible; DataForSeoBot/1.0; +https://dataforseo.com/dataforseo-bot)', 'blocked crawler'],
  'Screaming Frog': ['Screaming Frog SEO Spider/20.2', 'blocked crawler'],
  'PetalBot': ['Mozilla/5.0 (Linux; Android 7.0;) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; PetalBot;+https://webmaster.petalsearch.com/site/petalbot)', 'blocked crawler'],
  'MegaIndex': ['Mozilla/5.0 (compatible; MegaIndex.ru/2.0; +http://megaindex.com/crawler)', 'blocked crawler'],
  'python-requests': ['python-requests/2.32.3', 'scripted client'],
  'aiohttp': ['Python/3.12 aiohttp/3.10.5', 'scripted client'],
  'Go': ['Go-http-client/1.1', 'scripted client'],
  'Java': ['Java/17.0.11', 'scripted client'],
  'okhttp': ['okhttp/4.12.0', 'scripted client'],
  'Scrapy': ['Scrapy/2.11.2 (+https://scrapy.org)', 'scripted client'],
  'Headless Chrome': ['Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36', 'scripted client'],
  'node-fetch': ['node-fetch/1.0 (+https://github.com/bitinn/node-fetch)', 'scripted client'],
  'an unknown bot': ['Mozilla/5.0 (compatible; FooBot/1.0; +https://foo.example/bot)', 'unknown bot'],
  'an unknown crawler': ['SomeCrawler/3.1', 'unknown bot'],
  'an unknown spider': ['my-spider (contact@example.com)', 'unknown bot'],
  'a scraper': ['Mozilla/5.0 (compatible; PriceScraper/1.0)', 'unknown bot'],
  'a bot hiding an allowed name inside its own': ['Mozilla/5.0 (compatible; NotGooglebot/1.0)', 'unknown bot'],
  'no user agent': ['', 'no user agent'],
  'a blank user agent': ['   ', 'no user agent'],
} as const

describe('classifyUserAgent', () => {
  it.each(Object.entries(BROWSERS))('serves %s', (_name, ua) => {
    expect(classifyUserAgent(ua)).toEqual({ action: 'allow', reason: 'browser or unidentified client' })
  })

  it.each(Object.entries(ALLOWED_BOTS))('serves %s (allowlisted)', (_name, ua) => {
    expect(classifyUserAgent(ua)).toEqual({ action: 'allow', reason: 'allowlisted' })
  })

  it.each(Object.entries(BLOCKED))('refuses %s', (_name, [ua, reason]) => {
    expect(classifyUserAgent(ua)).toEqual({ action: 'block', reason })
  })

  it('refuses a missing header', () => {
    expect(classifyUserAgent(null)).toEqual({ action: 'block', reason: 'no user agent' })
    expect(classifyUserAgent(undefined)).toEqual({ action: 'block', reason: 'no user agent' })
  })

  it('matches tokens case-insensitively', () => {
    expect(classifyUserAgent('GOOGLEBOT/2.1').action).toBe('allow')
    expect(classifyUserAgent('gptbot/1.0').action).toBe('block')
  })
})

describe('crawler lists', () => {
  const allowed = Object.values(ALLOWED_CRAWLERS).flat() as string[]
  const blocked = Object.values(BLOCKED_CRAWLERS).flat() as string[]
  const asUserAgent = (token: string) => `Mozilla/5.0 (compatible; ${token}/1.0; +https://example.com/info)`

  it('allow every allowlisted token', () => {
    expect(allowed.filter(token => classifyUserAgent(asUserAgent(token)).action !== 'allow')).toEqual([])
  })

  it('block every listed crawler by name (none is shadowed by an allowlisted token)', () => {
    expect(blocked.filter(token => classifyUserAgent(asUserAgent(token)).reason !== 'blocked crawler')).toEqual([])
  })

  it('block every scripted client', () => {
    expect(SCRIPTED_CLIENTS.filter(token => classifyUserAgent(`${token}/1.0`).reason !== 'scripted client')).toEqual([])
  })

  it('have no token in two lists, and no duplicates', () => {
    const all = [...allowed, ...blocked, ...BLOCKED_ROBOTS_ONLY_TOKENS, ...SCRIPTED_CLIENTS].map(t => t.toLowerCase())
    expect(all.filter((token, i) => all.indexOf(token) !== i)).toEqual([])
  })

  it('keep related but different crawlers apart (whole tokens only)', () => {
    expect(classifyUserAgent(asUserAgent('Claude-User')).action).toBe('allow')
    expect(classifyUserAgent(asUserAgent('ClaudeBot')).action).toBe('block')
    expect(classifyUserAgent(asUserAgent('meta-externalfetcher')).action).toBe('allow')
    expect(classifyUserAgent(asUserAgent('meta-externalagent')).action).toBe('block')
    expect(classifyUserAgent(asUserAgent('facebookexternalhit')).action).toBe('allow')
    expect(classifyUserAgent(asUserAgent('FacebookBot')).action).toBe('block')
  })
})
