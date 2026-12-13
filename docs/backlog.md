# Backlog: GCP cost reduction and blog reliability

Working tracker for the cost-reduction effort started 2026-12-04. It records **what** we plan to do, **why**, the
decisions behind it, and the **status** of each item, so that anyone (or any agent) can pick up where the last person
stopped. Update the status and the notes of an item in the same change that implements it.

Status: `TODO` · `IN PROGRESS` · `DONE` · `BLOCKED` (says on what) · `DEFERRED` · `OWNER` (needs the site owner:
console access, hPanel, DNS, billing; not doable from the repo).

## Context

- GCP bill is ~$13/month, of which the frontend is ~$8: Cloud Run instance time and internet egress.
- Egress is mostly the home page videos (served with no useful cache headers) and junk crawlers.
- The `/blog` reverse proxy to WordPress (Hostinger) had no upstream timeout. A silent change on Hostinger once made
  blog requests stall, which kept Cloud Run instances busy (billed) for a long time.
- Goals: (1) optimise or remove the home page videos; (2) block unnecessary crawlers while keeping search engines,
  social link previews and AI search; (3) correct upstream timeouts and stall handling for the blog; stretch: fix
  known bugs (`it.fails`, docs/testing.md → Known bugs) in code we touch.

### Baseline measured before any change (2026-12-04)

| What | Value |
|---|---|
| `npm run typecheck` / `npm test` / `npm run build` | pass / 888 passed + 18 expected fail / pass |
| `npx eslint .` | 49 errors, 3 warnings (README said 55). Don't add new ones |
| Home page HTML | 240 KB raw, 31 KB gzip |
| Home page videos (all autoplay, downloaded in full on every visit) | 7.53 MB: `bg-video.mp4` 5.57 MB (720p, 5.4 Mbit/s, unused audio track, shown under a 90 % opaque overlay), 3 demo clips 0.53–0.74 MB (1080×1080, displayed ≤ 400 CSS px) |
| `Cache-Control` on `public/` files | `public, max-age=0` + weak ETag (every visit revalidates; a Range request with `If-Range` and a weak ETag re-downloads the whole file) |
| A scanner probe (`/wp-login.php`, `/.env`) | full 404 page: 43 KB raw, 8 KB gzip |
| Trial re-encode of a demo clip at 800×800, CRF 28, no audio | 114–144 KB each (−80 %), visually identical at display size |

Large downloads also cost Cloud Run **instance time**: the request stays open (billed) while a slow client downloads
5.5 MB. So the videos cost both egress and CPU.

## Decisions (site owner, 2026-12-04)

| # | Decision |
|---|---|
| D1 | Keep the demo videos, optimised and lazy-loaded. Drop the hero background video; a CSS gradient instead ("background videos suit marketing landing pages, not an app home page"). |
| D2 | Bots allowed: search engines (Google, Bing, DuckDuckGo, Apple, Yandex, Baidu, …; except PetalBot, A6), social link previews (Meta `facebookexternalhit`, LinkedIn, X, Slack, …), AI search / user-triggered fetchers (OAI-SearchBot, ChatGPT-User, PerplexityBot, Perplexity-User, Claude-SearchBot, Claude-User). Blocked: AI *training* crawlers (GPTBot, ClaudeBot, CCBot, Bytespider, Amazonbot, meta-externalagent, …) and SEO/marketing crawlers. |
| D3 | Unknown bots: anything that identifies as a bot/crawler/spider and is not on the allowlist is blocked. |
| D4 | Nothing known uses XML-RPC: block `xmlrpc.php`. WordPress admin should not go through the public proxy long term (see O3). |
| D5 | Blog upstream timeouts: connect 3 s, first byte 10 s, total 15 s (under Cloud Run's 30 s request timeout); after 5 consecutive failures fail fast for 30 s. |
| D6 | Cloudflare: consider later if it gives meaningful savings (O2). |
| D8 | (2026-12-04) Stop after T1–T6. The blog items (T7–T9, O3, O4) are deferred: the blog works today, and it may move into the app or be retired. The optional/stretch items (T10–T14) are deferred: out of time, and T1–T6 cover the main costs. |

### Assumptions (no data yet; revisit with O1)

- A1: The bot lists in T4–T6 are based on publicly documented crawler user agents, not on this site's logs. O1 will
  show which agents actually cost bytes; adjust the lists then.
- A2: Answer D4 was read as "nothing that I know of uses XML-RPC" (Jetpack, the WordPress mobile app and pingbacks
  stop working once it is blocked).
- A3: `/blog/wp-login.php` and `/blog/wp-admin/` stay reachable through the proxy until O3 gives admins another way
  in. Opening `http://<hostinger-ip>/blog/wp-admin` directly is **not** a replacement: the IP is most likely shared
  between many Hostinger sites (the site is chosen by the `Host` header, so the bare IP shows another site or a
  default page), WordPress redirects every admin page to its configured `https://coursecorrect.fyi/blog` address
  (back through the proxy), and without TLS the password crosses the internet in clear text.
- A4: Why SSL is probably off on Hostinger: Hostinger cannot issue a certificate for `coursecorrect.fyi` (its DNS
  points at Cloud Run, so Let's Encrypt validation fails), and a "force HTTPS" rule would redirect the proxy's plain
  HTTP requests to `https://coursecorrect.fyi/...`, which the proxy follows back to itself (loop). Turning SSL off was
  the quick way out. The clean setup is O3.

- A5: Scripted HTTP libraries (`python-requests`, `Go-http-client`, `Java`, `okhttp`, headless Chrome, …) are
  blocked as unknown bots, but `curl` and `Wget` are allowed: they are what people use to check the site by hand
  (docs/deployment-gcp.md → Verify) and mostly low volume; scrapers can fake any user agent anyway. One line in
  `SCRIPTED_CLIENTS` (`src/lib/bots.ts`) to change.
- A6 (2026-12-12): PetalBot (Petal Search, Huawei) is blocked (`searchWithoutVisitors` in `src/lib/bots.ts`): it was
  the third most frequent junk crawler in the November 2026 logs (49 requests in the sample), and Petal Search has a
  very small share outside Huawei phones in China. Visits measured on 2026-12-12 with the Cloud Run request logs
  (2026-11-13 to 2026-12-12): no request with a `petalsearch` referrer, against 1,571 with a Google referrer. Re-check
  the same way (`httpRequest.referer:"petalsearch"`, last 30 days) and unblock it if Petal Search starts sending
  visitors. The other aggressive search engines (YandexBot, Baiduspider, Sogou) stay allowed: block one only if O1
  shows it costs real money for no visitors.

## Tracker

| ID | Item | Status |
|---|---|---|
| T1 | Replace the hero background video with a CSS gradient | DONE (2026-12-04) |
| T2 | Slim the demo videos: re-encode, versioned names, posters, lazy play, reduced motion | DONE (2026-12-04) |
| T3 | Cache headers for `public/` assets (immutable for versioned media) | DONE (2026-12-04) |
| T4 | `robots.txt`: per-bot rules | DONE (2026-12-04) |
| T5 | Middleware: cheap 404 for scanner probes, block `xmlrpc.php` | DONE (2026-12-04) |
| T6 | Middleware: user-agent filter (403 for blocked bots, allowlist wins) | DONE (2026-12-04) |
| T7 | Blog proxy: timeouts, abort on disconnect, size cap, no caching of errors | DEFERRED (D8: blog may move into the app or be retired) |
| T8 | Blog proxy: fail fast (circuit breaker) and in-flight cap | DEFERRED (D8: blog may move into the app or be retired) |
| T9 | Blog upstream as a runtime, server-only setting (`BLOG_UPSTREAM`), HTTPS-ready | DEFERRED (D8: blog may move into the app or be retired) |
| T10 | Timeouts on server-side backend calls (metadata, subjects sitemap, NextAuth refresh/logout) | DEFERRED (D8) |
| T11 | Cache the subjects sitemap; fix B20 (sitemap XML escaping, priority 0, duplicate names) | DEFERRED (D8) |
| T12 | Known bugs: (a) B7, B16, B17, B28; (b) B19, B26, B5; (c) B27 | DEFERRED (D8) |
| T13 | Compress the about-us images (~640 KB of PNG/JPG) | DEFERRED (D8) |
| T14 | Lighter 404 page for real (non-probe) misses (43 KB today) | DEFERRED (D8; only if O1 shows many 404s) |
| O1 | Measure: top user agents and paths by bytes from Cloud Run request logs | OWNER |
| O2 | Evaluate Cloudflare (free plan) in front of the site | OWNER (later, with O1 data) |
| O5 | Deploy T1–T6 and run the rollout checks below | OWNER (next) |
| O3 | Blog origin hostname with TLS on Hostinger; admin access through it | DEFERRED (D8, with the blog) |
| O4 | Deploy: set `BLOG_UPSTREAM` on the Cloud Run service (after T9) | DEFERRED (D8, with T9) |

## Items

### T1: Replace the hero background video with a CSS gradient (DONE 2026-12-04)

Why: `bg-video.mp4` is 5.57 MB of the 7.53 MB of video every home page visit downloads, and it is shown under a
90 % opaque overlay (barely visible). D1.
What: delete `public/bg-video.mp4` and the `<video>` element; the hero backdrop becomes a gradient that reproduces
the colours the overlaid video showed (sampled from its frames). Zero bytes.
Verify: home page test asserts the hero has no video and the demo videos are the only ones; the mutation
`ui/home-hero-no-video` re-adds a background video and must be killed.
Result: `src/app/page.tsx` (`StyledHeroBackdrop` replaces the `<video>` and the overlay), `public/bg-video.mp4`
deleted, `src/app/page.test.tsx` (new test "has no video in the hero"), mutation `ui/home-hero-no-video` replaces
the obsolete `ui/home-hero-video-inline`, README (static assets, docs list, lint count 55 → 49). Checked: typecheck,
889 passed + 18 expected fail, known bugs 18 OK, lint 49 errors (unchanged), build, `ui/home*` mutations 9/9
killed. On the standalone server the home page now references 3 videos, 1.97 MB in total (was 7.53 MB, −74 %);
`/bg-video.mp4` is 404; the gradient is in the server-rendered CSS (no flash before hydration). Visual check was
done by rendering the gradient next to an overlaid video frame: same tones, plus a faint
brand glow like the other pages' heroes. Worth a look in a real browser before deploying.

### T2: Slim the demo videos (DONE 2026-12-04)

Why: 3 clips, 1.97 MB, 1080×1080 shown at ≤ 400 CSS px, autoplayed (so downloaded) even if never scrolled to.
What: re-encode to 800×800 H.264, no audio, `+faststart`, under versioned names in `public/media/`, poster images,
`preload="none"` and play only while in view (IntersectionObserver), no autoplay for `prefers-reduced-motion`, render
the `alt` prop as an accessible name (was ignored). A script to re-encode; rewrite docs/video-optimization.md (it
claimed 1-year cache headers that didn't exist).
Result:
- `public/media/{search-a-topic,real-outcomes,overthinking-it}.v2.{mp4,webp}`: clips 144 + 92 + 131 KB = 366 KB
  (was 1.97 MB, −81 %), posters 21 + 27 + 28 KB. Text in the clips checked frame by frame at 2× display size:
  indistinguishable from the masters. Old `public/*.mp4` deleted (masters are in git history).
- `scripts/encode-video.sh`: reproducible encode + poster; refuses to overwrite an existing version.
- `src/components/OptimizedVideo.tsx`: `preload="none"`, no `autoPlay`, plays within 200 px of the viewport and
  pauses when it leaves, reduced motion → poster + controls, `NotAllowedError` → controls (an `AbortError` from
  scrolling past is ignored), `width`/`height` attributes reserve the box (a `styled('video')`: MUI's `Box` had turned
  them into CSS, caught by a test), `alt` → `aria-label` and fallback text.
- Harness: `src/test/browser.ts` has a controllable IntersectionObserver (`setIntersecting`, `observersOf`) and
  no-op `play`/`pause` (jsdom logs "not implemented"); self-tests in `src/test/harness.test.tsx`; docs/testing.md.
- Tests: new `src/components/OptimizedVideo.test.tsx` (9), home page test asserts no autoplay, `preload="none"`,
  versioned poster per clip, and names that describe each clip. 8 new `ui/video-*` mutations, all killed.
- Also fixed two pre-existing stale mutations (`ui/about-team`, `ui/privacy-section`: their `find` text had been
  renamed in the code, so a full `npm run test:mutations` refused to start). Both killed now.
- Checked: typecheck, 901 passed + 18 expected fail, known bugs 18 OK, lint 47 errors (was 49: the old component's
  `any`s), build; `ui/home*`, `ui/video*` mutations all killed. On the standalone server the home HTML has the three
  `<video preload="none" poster=… width="800" height="800" aria-label=…>` without `autoplay`, and the files are served.
- Per home visit: 0 video bytes up front (was 7.53 MB before T1), 77 KB of posters (browsers fetch posters eagerly),
  clips only when scrolled near. Follow-ups: old URLs (`/search-a-topic.mp4`, `/bg-video.mp4`, …) now get the full
  43 KB 404 page; T5 answers them with a tiny 410. Posters could also be deferred (set on intersection) if O1 shows
  it matters.

### T3: Cache headers for `public/` assets (DONE 2026-12-04)

Why: `public, max-age=0` makes every visit revalidate (or re-download) every file.
What: `headers()` in next.config.ts: `/media/*` → `public, max-age=31536000, immutable`; other public images →
`public, max-age=86400, stale-while-revalidate=604800`. Next's static server keeps a `Cache-Control` set by
`headers()` (checked in `send`: it only sets its default when none is set).
Result:
- `next.config.ts`: `IMMUTABLE_CACHE` for `/media/:path*`; `STATIC_FILE_CACHE` for `/images/:path*` and for image
  files at the root of `public/` (one segment with an image extension: never a page).
- `src/config/static-assets.test.ts` (new): every `public/media/` name is versioned; `PUBLISHED_MEDIA` lists every
  media file with its SHA-256, so changing a published file in place (which immutable caching would hide from
  returning visitors) fails the suite; every file in `public/` gets the intended rule, matched with Next's own
  `getPathMatch`; pages, sitemaps, robots.txt, `/api`, `/blog/*` and `/_next/static` are untouched; every file the
  root layout links to (icons, Open Graph/Twitter images) exists.
- Fixed on the way: the Apple touch icon was linked as `/images/apple-icon.png` but lives at `/apple-icon.png`, so
  every request for it got the 43 KB 404 page (`src/app/layout.tsx`).
- Mutations `cache/*` (5) and `layout/apple-icon`: all killed.
- Checked: typecheck, 917 passed + 18 expected fail, known bugs 18 OK, lint 47 errors, build. Standalone server:
  media `public, max-age=31536000, immutable`; `/images/*`, `/favicon.ico`, `/apple-icon.png`, `/logo-white.svg`
  `public, max-age=86400, stale-while-revalidate=604800`; `/`, `/search`, `/robots.txt`, `/sitemap.xml` unchanged;
  404s under `/media/` and for missing images keep Next's `private, no-cache, no-store` (a file requested before it
  is deployed is not cached as missing); Range → 206, `If-None-Match` → 304.
- Docs: docs/video-optimization.md (how immutability is enforced; step 4 of "Changing a clip"), README.

### T4–T6: Crawler control (DONE 2026-12-04)

Why: junk crawlers cost egress and Cloud Run time (course pages also a backend call); vulnerability scanners got the
full 404 page (43 KB) for every probe; `/blog/xmlrpc.php` brute force went through Cloud Run to WordPress. D2–D4.
Blocking in the app still costs one small Cloud Run request per refused request; blocking at the edge needs O2
(Cloud Armor needs a load balancer, ~$18/month, more than the whole bill).

What was done:
- `src/lib/bots.ts` (new, edge-safe): the single source for robots.txt and the middleware. `ALLOWED_CRAWLERS`
  (search engines incl. all of Google's and Bing's crawlers, DuckDuckGo, Apple, Yandex, Baidu, Naver, Seznam, Sogou,
  Qwant, Mojeek, Coc Coc; link previews incl. Meta `facebookexternalhit`/`meta-externalfetcher`, X, LinkedIn,
  Slack, Discord, Telegram, WhatsApp, Pinterest, Reddit, Bluesky, Mastodon; AI search / user-triggered fetchers
  OAI-SearchBot, ChatGPT-User, PerplexityBot, Perplexity-User, Claude-SearchBot, Claude-User, MistralAI-User;
  monitoring: Cloud Monitoring uptime checks, Lighthouse/PageSpeed). `BLOCKED_CRAWLERS` (AI training incl. GPTBot,
  ClaudeBot, CCBot, Bytespider, Amazonbot, meta-externalagent, FacebookBot, cohere, Diffbot; SEO/marketing incl.
  Ahrefs, Semrush, Majestic, Moz, DataForSEO, Screaming Frog, MegaIndex). `BLOCKED_ROBOTS_ONLY_TOKENS`
  (Google-Extended, Applebot-Extended: AI-training opt-outs that don't affect search). `SCRIPTED_CLIENTS` (A5).
  `classifyUserAgent()`: empty UA → block; allowlist wins; then blocklist, scripted clients, and a generic
  `…bot/crawler/spider/scraper` rule (with an exception for CUBOT phones, whose model name contains "bot"). Tokens
  match whole names only (`Claude-User` ≠ `ClaudeBot`, `NotGooglebot` isn't Googlebot).
- T4 `src/app/robots.ts`: one group naming every blocked crawler with `Disallow: /`; `*` keeps `/admin/`, `/saved`,
  `/api/` out and now also `/media/`.
- T5 `src/lib/probes.ts` (new): tiny `404` for PHP/WordPress/CGI paths and config/backup extensions outside `/blog`,
  hidden files anywhere (`/.env`, `/blog/.git/config`; `/.well-known/` allowed), config/backup extensions in `/blog`
  (its `.php` and `.zip` downloads pass); tiny `410 Gone` for the removed videos; tiny `403` for `/blog/xmlrpc.php`.
  Paths are decoded, lower-cased and have repeated slashes collapsed before matching. `/learn/` and `/subjects/` are
  never treated as probes (subject slugs come from data and may contain dots). `/blog/wp-login.php` and
  `/blog/wp-admin/` still reach WordPress (A3).
- T6 `src/middleware.ts`: probes first, then the user-agent filter (tiny `403`, except `/robots.txt`, which every
  client may read), then the www redirect (so refused crawlers aren't redirected first). The matcher is unchanged:
  `/api`, `/_next/static`, `/_next/image` and `/favicon.ico` don't run the middleware.
- Tests: `src/lib/bots.test.ts` (real user agents of browsers, allowed and blocked crawlers, list consistency),
  `src/app/robots.test.ts` (the rendered robots.txt read the way RFC 9309 crawlers read it), `src/middleware.test.ts`
  (probes, blog paths that must pass, crawler handling, order). The tests found that Mastodon's link-preview fetcher
  (it ends its user agent with "Bot") would have been refused: added to the allowlist.
- Mutations: `robots/*` (4), `bots/*` (8), `middleware/*` (5), `probes/*` (8): 25 killed.
- Docs: docs/deployment-gcp.md (troubleshooting a 403 or a tiny 404/410, how to allow a service), README.
- Checked: typecheck, 1068 passed + 18 expected fail, known bugs 18 OK, lint 47 errors, build. Standalone server:
  browser `/` 200; Googlebot `/learn/…` 200; GPTBot `/` and `/media/…` 403 (10 B), GPTBot `/robots.txt` 200;
  no user agent 403; curl 200; python-requests and "FooBot" 403; `/wp-login.php`, `/.env` 404 (10 B, was 43 KB);
  `/bg-video.mp4` 410; `/blog/xmlrpc.php` 403; `/blog/wp-login.php` reaches the proxy; www → 301.
- Follow-ups: tune the lists with O1 (A1, A6); T14 if real 404s turn out to be common.

### T7: Blog proxy: timeouts and cleanup (DEFERRED, D8)

Residual risk while deferred: the `/blog` proxy still has no upstream timeout. If WordPress stalls again, each blog
request holds its Cloud Run request open until Cloud Run's 30 s request timeout (`cloudbuild.yaml`) cuts the visitor
off, and the connection to WordPress may stay open in the instance after that. Warning signs: Cloud Run request
latency for `/blog/*` near 30 s, `504`s in the request logs, or instance count / billable time rising without more
traffic. T7 + T8 are the fix (designs below); the simulated WordPress in `src/app/blog/[[...slug]]/route.test.ts`
can stall a response with MSW's `delay('infinite')`. If the blog moves into the app or is retired, drop T7–T9 and O3–O4
and remove the proxy route.

Why: no timeout at all today. A dead or black-holed IP stalls each request ~2 minutes in TCP connect; a server that
accepts but never answers stalls it forever. Cloud Run cuts the visitor off at 30 s, but the upstream socket and the
pending work stay in the instance.
What: D5 timeouts (connect 3 s, first byte 10 s, total 15 s across redirect hops); abort the upstream request when
the visitor disconnects; cap the buffered response size; 504/502 with `Cache-Control: no-store` and `Retry-After`;
don't add the default `public, max-age=3600` to 5xx responses.

### T8: Blog proxy: fail fast (DEFERRED, D8)

Why: while WordPress is down, every crawler request would still wait for the timeout.
What: per-instance circuit breaker (5 consecutive failures → 503 immediately for 30 s, then one probe request), a cap
on concurrent upstream requests, one structured log line when it opens/closes (for a log-based alert).

### T9: Blog upstream as a runtime setting (DEFERRED, D8)

Why: the upstream is `NEXT_PUBLIC_HOSTINGER_IP`, a Docker build arg; `NEXT_PUBLIC_*` values are normally inlined at
build time, so a Hostinger IP change needs a rebuild and redeploy. (To confirm during T9 with a build that sets it.)
Also plain HTTP on port 80, visitor cookies included.
What: server-only `BLOG_UPSTREAM` URL read at runtime (`http://1.2.3.4` today, `https://<origin-host>` after O3),
falling back to `NEXT_PUBLIC_HOSTINGER_IP`; `cloudbuild.yaml`, `.env.example`, docs. HTTPS with SNI for the origin
host, while the `Host` header stays `coursecorrect.fyi`.

### T10–T14 (optional / stretch; DEFERRED, D8)

- T10: the server's backend calls (`generateMetadata` of `/learn` and `/subjects`, the subjects sitemap, NextAuth
  refresh and logout) have no timeout either: the same stall risk against the backend. `AbortSignal.timeout`.
- T11: `/sitemap/subjects.xml` calls the backend on every request; cache it (`revalidate`). Fix B20 on the way.
- T12: known bugs in batches. (a) one-liners: B7 breadcrumb link, B16 `formatDuration` rounding, B17 `100$` typo,
  B28 hard-coded id; (b) interaction: B19 double submit, B26 tooltip on a disabled button, B5 sending while answering;
  (c) B27 accessible names.
- T13: about-us images (`friends_at_home.jpg` 263 KB, `light_bulb_man.png` 277 KB, `girl_with_lens.png` 103 KB) to
  WebP at display size.

### Owner tasks (outside the repo)

**O1: Measure where the bytes go.** With Log Analytics enabled on the `_Default` log bucket (free upgrade), in Logs →
Log Analytics:

```sql
SELECT http_request.user_agent, COUNT(*) AS n, SUM(http_request.response_size)/1e9 AS gb
FROM `PROJECT_ID.global._Default._AllLogs`
WHERE log_id = 'run.googleapis.com/requests'
  AND resource.labels.service_name = 'cc-frontend'
  AND timestamp > TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 DAY)
GROUP BY 1 ORDER BY gb DESC LIMIT 50
```

Repeat with `http_request.request_url` instead of the user agent for the paths. Use it to adjust the lists of T4–T6
(A1) and to measure the effect of T1–T3 a few weeks after deploying.

**O2: Cloudflare (free plan) in front of the site.** Why it could pay off: it caches static files at the edge (the
videos and images would then leave Cloud Run once per edge location, not once per visitor), its bot controls
("Block AI bots", Bot Fight Mode) reject bad crawlers before they reach Cloud Run (no request, no instance time), and
it absorbs floods. After T1–T6 the remaining savings are probably small (the big egress item is gone and bots are
already turned away cheaply), so decide with O1 data. Caveats: Cloud Run domain mappings issue their own Google
certificate, which can fail behind Cloudflare's proxy; the usual setups are Cloudflare → `*.run.app` with a Worker
or Origin Rule rewriting the Host, or keeping the domain mapping with Cloudflare's SSL mode "Full". The
`X-Forwarded-For` handling in `src/lib/server/relay.ts` (`visitorIpFrom`) must be revisited (Cloudflare adds a hop;
use `CF-Connecting-IP` only if requests can't bypass Cloudflare).

**O3: Blog origin hostname with TLS (Hostinger hPanel + DNS).** Suggested setup:
1. DNS: `A blog-origin.coursecorrect.fyi → <hostinger-ip>` (any name; not proxied by anything).
2. hPanel: add `blog-origin.coursecorrect.fyi` to the WordPress site (alias/parked domain) and issue its SSL
   certificate (Let's Encrypt works, since that name's DNS points at Hostinger). Don't force HTTPS for
   `coursecorrect.fyi` itself on Hostinger.
3. Check: `curl -sI https://blog-origin.coursecorrect.fyi/blog/ -H 'Host: coursecorrect.fyi'` should answer from
   WordPress (a 421 means the server wants SNI and Host to match; then the proxy must send `Host:
   blog-origin.coursecorrect.fyi` and WordPress must accept it).
4. After T9 and O4: `BLOG_UPSTREAM=https://blog-origin.coursecorrect.fyi`. An IP change on Hostinger is then only a
   DNS record, and nothing crosses the internet in clear text.
5. Admin access: log in through the origin hostname (may need `WP_HOME`/`WP_SITEURL` handling in `wp-config.php` so
   WordPress doesn't redirect to the public domain), or hPanel's "WordPress admin" button. Then
   `/blog/wp-login.php` and `/blog/wp-admin/` can be blocked on the public proxy (follow-up to T5).

**O4: Deploy `BLOG_UPSTREAM`** (after T9): `gcloud run services update cc-frontend --region=$REGION
--update-env-vars=BLOG_UPSTREAM=http://<hostinger-ip>` (or the O3 URL), and drop `_NEXT_PUBLIC_HOSTINGER_IP`
from the build substitutions.

## Rolling out T1–T6 (O5)

Nothing in the deployment changes: same `cloudbuild.yaml`, substitutions and secrets. The new `public/media/` files
ship in the image like the rest of `public/`.

Before deploying: `npm run verify` and the local crawler check
(docs/deployment-gcp.md → "5. Crawler access", "Before deploying").

After deploying:
1. Home page in a browser: gradient hero (no video), the three demo clips play when scrolled to. Lazy loading and
   caching: see the Chrome checks in the handoff notes below.
2. `curl -sI $SITE_URL/media/search-a-topic.v2.mp4 | grep -i cache-control` → `public, max-age=31536000, immutable`;
   `curl -sI $SITE_URL/wp-login.php` → `404` with a tiny body; `curl -sI $SITE_URL/bg-video.mp4` → `410`.
3. Crawler access: docs/deployment-gcp.md → "5. Crawler access", "After deploying" (check:crawlers, Search Console
   live test and robots.txt report, Bing, Sharing Debugger, LinkedIn Post Inspector, the 403 log query).
4. A few weeks later: O1 (bytes by user agent and path) to measure the effect and tune the crawler lists (A1, A6).

## Session log

- 2026-12-04: backlog created; T1–T6 done; crawler check script and rollout/crawler-access docs added;
  T7–T14, O3, O4 deferred (D8). Verification at the end: typecheck, 1068 passed + 18 expected fail, known bugs 18 OK,
  lint 47 errors / 3 warnings (baseline 49 / 3), build, all new mutations killed, `check:crawlers` all ok against the
  standalone build.
- 2026-12-12: PetalBot moved from the allowed search engines to the blocked crawlers (A6).
- 2026-12-12: Petal Search visits measured in the request logs: none in 30 days (A6).
- 2026-12-12: the demo clips' dark-mode shadow is a CSS rule (`theme.applyStyles('dark', …)`) instead of a
  `theme.palette.mode` check, which gave dark-mode visitors the light shadow after hydration.

## Handoff notes

- Setup: `npm ci`, then `npm run verify` (typecheck, tests, known bugs, build with placeholder env).
- Per item: `npm run typecheck`, `npm test`, `npm run test:known-bugs`, `npx eslint .` (≤ 49 errors), `npm run
  build`; add mutations for new behaviour to `scripts/mutations.mjs` and run them filtered
  (`npm run test:mutations -- <id prefix>`).
- Checking headers for real: after `npm run build`, `cp -r public .next/standalone/ && cp -r .next/static
  .next/standalone/.next/`, then `PORT=3100 node .next/standalone/server.js` and curl. The process is named
  `next-server` (`pkill -f next-server`).
- Manual check of the lazy video loading (T2) in Chrome: DevTools → Network, "Disable cache", filter `mp4`, reload
  at the top of the home page: no `.mp4` requests (only the three `.webp` posters); scrolling down, each `.mp4`
  request (often `206`) appears just before its clip is visible. Console:
  `[...document.querySelectorAll('video')].map(v => v.paused)` is all `true` at the top, `false` for a clip in view.
  DevTools → Rendering → "Emulate CSS media feature prefers-reduced-motion: reduce", reload: posters with controls,
  no `.mp4` request until play is pressed. With "Disable cache" off, a second visit shows the media as
  `(disk cache)` / `(memory cache)` without a request (T3).
- Manual check of the crawler filter (T6) in Chrome: DevTools → ⋮ → More tools → Network conditions → untick "Use
  browser default" under User agent, enter `GPTBot/1.2`, reload: the page is just "Forbidden". `Googlebot/2.1`: the
  normal page. From a shell: `curl -s -o /dev/null -w '%{http_code}\n' -A 'GPTBot/1.2' <url>` → 403.
- Blog upstream stalls are simulated in tests with MSW.
