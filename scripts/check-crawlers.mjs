#!/usr/bin/env node
/**
 * Checks which crawlers a running site serves (src/lib/bots.ts, src/middleware.ts): requests a few pages with the
 * real user agents of allowed and blocked clients and compares the status codes with what they should be.
 *
 *   node scripts/check-crawlers.mjs https://coursecorrect.fyi
 *   node scripts/check-crawlers.mjs http://127.0.0.1:3100        # a local production build (see docs/deployment-gcp.md)
 *
 * Exit code 1 if anything differs. It only proves the site's own filter lets a user agent in; the search engines'
 * own tools (docs/deployment-gcp.md → "Crawler access") prove that the real crawlers get through.
 */
import http from 'node:http'
import https from 'node:https'

const base = process.argv[2]
if (!base || !/^https?:\/\//.test(base)) {
  console.error('usage: node scripts/check-crawlers.mjs <base URL, e.g. https://coursecorrect.fyi>')
  process.exit(2)
}

// Pages every allowed client must get (2xx/3xx); blocked clients must get 403 on them but may read robots.txt.
const PAGES = ['/', '/about-us', '/sitemap.xml']

const ALLOWED = {
  'Chrome (browser)': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Safari iPhone (browser)': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  'curl': 'curl/8.5.0',
  'Googlebot smartphone': 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.69 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  'Google-InspectionTool': 'Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)',
  'Googlebot-Image': 'Googlebot-Image/1.0',
  'bingbot': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36',
  'DuckDuckBot': 'DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)',
  'Applebot': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)',
  'YandexBot': 'Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)',
  'Facebook link preview': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  'Twitterbot': 'Twitterbot/1.0',
  'LinkedInBot': 'LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)',
  'Slackbot': 'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)',
  'Discordbot': 'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
  'WhatsApp': 'WhatsApp/2.23.20.0 A',
  'OAI-SearchBot': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot',
  'ChatGPT-User': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
  'PerplexityBot': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
  'Claude-SearchBot': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +Claude-SearchBot@anthropic.com)',
  'Lighthouse / PageSpeed': 'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse',
  'Cloud Monitoring uptime check': 'GoogleStackdriverMonitoring-UptimeChecks(https://cloud.google.com/monitoring)',
}

const BLOCKED = {
  'GPTBot (AI training)': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot',
  'ClaudeBot (AI training)': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
  'Bytespider (AI training)': 'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)',
  'meta-externalagent (AI training)': 'meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)',
  'AhrefsBot (SEO)': 'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)',
  'SemrushBot (SEO)': 'Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)',
  'python-requests (script)': 'python-requests/2.32.3',
  'unknown bot': 'Mozilla/5.0 (compatible; FooBot/1.0; +https://foo.example/bot)',
  'no user agent': null,
}

function get(url, userAgent) {
  const { request } = url.startsWith('https:') ? https : http
  const headers = userAgent === null ? {} : { 'User-Agent': userAgent }
  return new Promise(resolve => {
    const req = request(url, { method: 'GET', headers, timeout: 15_000 }, res => {
      res.resume()
      res.on('end', () => resolve(res.statusCode))
    })
    req.on('timeout', () => req.destroy(new Error('timeout')))
    req.on('error', error => resolve(`error: ${error.message}`))
    req.end()
  })
}

const served = status => typeof status === 'number' && status >= 200 && status < 400
let failures = 0

async function check(name, userAgent, shouldServe) {
  const results = []
  for (const path of [...PAGES, '/robots.txt']) {
    const status = await get(new URL(path, base).toString(), userAgent)
    const ok = path === '/robots.txt' ? served(status) : shouldServe ? served(status) : status === 403
    if (!ok) failures++
    results.push(`${path} ${status}${ok ? '' : ' ✗'}`)
  }
  const bad = results.some(r => r.endsWith('✗'))
  console.log(`${bad ? 'FAIL' : 'ok  '}  ${(shouldServe ? 'allowed ' : 'blocked ') + name}`.padEnd(48) + results.join('  '))
}

console.log(`Checking ${base} (allowed: 2xx/3xx on every page; blocked: 403 on pages; everyone: robots.txt)\n`)
for (const [name, ua] of Object.entries(ALLOWED)) await check(name, ua, true)
for (const [name, ua] of Object.entries(BLOCKED)) await check(name, ua, false)
console.log(failures === 0 ? '\nAll as expected.' : `\n${failures} unexpected result(s).`)
process.exit(failures === 0 ? 0 : 1)
