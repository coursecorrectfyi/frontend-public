/**
 * Which automated clients may use the site: the single source for robots.txt (src/app/robots.ts) and the
 * user-agent filter in src/middleware.ts. Decisions and reasons: docs/backlog.md → D2, D3, A5, T4, T6.
 *
 * Every crawl costs Cloud Run time and egress, and for course pages a backend call too. So:
 * - allowed: search engines, social link previews, AI search and user-triggered AI fetchers, monitoring we use;
 * - blocked: AI *training* crawlers, SEO/marketing crawlers, scripted HTTP libraries, and any other client that calls
 *   itself a bot, crawler or spider (unknown bots).
 *
 * The allowlist always wins. User agents can be faked, so this only stops clients that say who they are; a scraper
 * posing as Googlebot gets through (verifying Googlebot needs reverse DNS per request: not worth it at our scale).
 *
 * Edge runtime: this module is imported by the middleware, so no Node.js APIs.
 *
 * To allow another client (e.g. an uptime monitor): add its user-agent token to ALLOWED_CRAWLERS.
 */

/**
 * User-agent tokens (product names) of clients that are always allowed, by kind. Matched as whole tokens,
 * case-insensitively: "Googlebot" also covers "Googlebot-Image/1.0", but "Claude-User" does not cover "ClaudeBot".
 */
export const ALLOWED_CRAWLERS = {
  searchEngines: [
    // Google (search, images, video, news, shopping, ads landing-page checks, Search Console tools, feeds)
    'Googlebot', 'Storebot-Google', 'Google-InspectionTool', 'GoogleOther', 'AdsBot-Google', 'Mediapartners-Google',
    'APIs-Google', 'FeedFetcher-Google', 'Google-Site-Verification', 'Google-Read-Aloud', 'GoogleProducer',
    'Google-Safety', 'Google-PageRenderer',
    // Microsoft Bing (also powers Ecosia, Yahoo and DuckDuckGo results)
    'bingbot', 'BingPreview', 'msnbot', 'adidxbot',
    'DuckDuckBot', 'DuckAssistBot', 'Applebot', 'YandexBot', 'YandexImages', 'YandexMobileBot', 'YandexRenderResourcesBot',
    'Baiduspider', 'Yeti', 'SeznamBot', 'Sogou', 'Qwantbot', 'MojeekBot', 'coccocbot',
  ],
  linkPreviews: [
    'facebookexternalhit', 'facebookcatalog', 'meta-externalfetcher', 'Twitterbot', 'LinkedInBot', 'Slackbot',
    'Slack-ImgProxy', 'Discordbot', 'TelegramBot', 'WhatsApp', 'Pinterestbot', 'redditbot', 'SkypeUriPreview',
    'Iframely', 'Embedly', 'vkShare', 'Viber', 'Snapchat', 'Bluesky', 'Mastodon',
  ],
  /** AI search indexes and fetches a person asked for (cited with a link): visitors, not training data. */
  aiSearch: [
    'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Perplexity-User', 'Claude-SearchBot', 'Claude-User',
    'MistralAI-User',
  ],
  /** Tools the site's owner uses: Cloud Monitoring uptime checks, Lighthouse / PageSpeed Insights. */
  monitoring: ['GoogleStackdriverMonitoring-UptimeChecks', 'Chrome-Lighthouse'],
} as const

/**
 * Crawlers told to stay away in robots.txt and refused by the middleware. They are listed by name (not only caught
 * as unknown bots) so that well-behaved ones stop at robots.txt without requesting anything else.
 */
export const BLOCKED_CRAWLERS = {
  /** Collect training data for AI models; no visitors in return. */
  aiTraining: [
    'GPTBot', 'ClaudeBot', 'anthropic-ai', 'Claude-Web', 'CCBot', 'Bytespider', 'Amazonbot', 'meta-externalagent',
    'FacebookBot', 'cohere-ai', 'cohere-training-data-crawler', 'Diffbot', 'ImagesiftBot', 'Timpibot', 'omgili',
    'Omgilibot', 'AI2Bot', 'Ai2Bot-Dolma', 'PanguBot', 'img2dataset', 'Webzio-Extended', 'Kangaroo Bot',
  ],
  /** SEO, backlink and marketing-intelligence crawlers: they crawl everything, often, for their own customers. */
  seoAndMarketing: [
    'AhrefsBot', 'AhrefsSiteAudit', 'SemrushBot', 'SiteAuditBot', 'MJ12bot', 'DotBot', 'rogerbot', 'BLEXBot',
    'DataForSeoBot', 'SeekportBot', 'serpstatbot', 'barkrowler', 'MegaIndex.ru', 'Screaming Frog SEO Spider',
    'ZoominfoBot', 'linkdexbot', 'SEOkicks', 'SenutoBot', 'BacklinksExtendedBot', 'AwarioBot', 'Mediatoolkitbot',
  ],
  /** Search engines that crawl a lot here without sending visitors (docs/backlog.md → A6). */
  searchWithoutVisitors: ['PetalBot'],
} as const

/**
 * robots.txt-only tokens: no crawler sends them as its user agent, they only say whether content fetched by the
 * company's regular crawler may train its AI models. Disallowing them doesn't affect Google or Apple search.
 */
export const BLOCKED_ROBOTS_ONLY_TOKENS = ['Google-Extended', 'Applebot-Extended'] as const

/**
 * HTTP libraries and headless browsers: scripts, not people. `curl` and `Wget` are deliberately not here (A5): they are
 * what people use to check the site by hand (docs/deployment-gcp.md), and scrapers can fake any user agent anyway.
 */
export const SCRIPTED_CLIENTS = [
  'python-requests', 'python-urllib', 'python-httpx', 'aiohttp', 'Go-http-client', 'Java', 'okhttp',
  'Apache-HttpClient', 'libwww-perl', 'node-fetch', 'undici', 'axios', 'Scrapy', 'HeadlessChrome', 'PhantomJS',
] as const

/** Self-described automated clients: "…bot", "…crawler", "…spider", "…scraper" (not followed by a letter). */
const UNKNOWN_BOT = /(?:bot|crawler|crawling|spider|scraper)(?![a-z])/i
/** Real browsers whose user agent trips UNKNOWN_BOT: CUBOT phones ("Android 10; CUBOT X30 Build/…"). */
const BROWSER_FALSE_POSITIVES = /\bcubot\b/i

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Matches any of the tokens as a whole token (not inside a longer name), case-insensitively. */
function tokenPattern(tokens: readonly string[]) {
  return new RegExp(`(?:^|[^a-z0-9_-])(?:${tokens.map(escapeRegExp).join('|')})(?![a-z0-9_])`, 'i')
}

const ALLOWED = tokenPattern(Object.values(ALLOWED_CRAWLERS).flat())
const BLOCKED = tokenPattern(Object.values(BLOCKED_CRAWLERS).flat())
const SCRIPTED = tokenPattern(SCRIPTED_CLIENTS)

export type BotVerdict =
  | { action: 'allow'; reason: 'allowlisted' | 'browser or unidentified client' }
  | { action: 'block'; reason: 'no user agent' | 'blocked crawler' | 'scripted client' | 'unknown bot' }

/** Whether a request with this User-Agent header may be served. */
export function classifyUserAgent(userAgent: string | null | undefined): BotVerdict {
  const ua = userAgent?.trim() ?? ''
  if (ua === '') return { action: 'block', reason: 'no user agent' } // every browser and real crawler sends one
  if (ALLOWED.test(ua)) return { action: 'allow', reason: 'allowlisted' }
  if (BLOCKED.test(ua)) return { action: 'block', reason: 'blocked crawler' }
  if (SCRIPTED.test(ua)) return { action: 'block', reason: 'scripted client' }
  if (UNKNOWN_BOT.test(ua) && !BROWSER_FALSE_POSITIVES.test(ua)) return { action: 'block', reason: 'unknown bot' }
  return { action: 'allow', reason: 'browser or unidentified client' }
}
