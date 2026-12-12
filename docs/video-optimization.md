# Home page videos

The home page shows three short demo clips, one per "how it works" step. Every byte of them is paid for twice: as
internet egress from Cloud Run, and as Cloud Run instance time while the download is in progress (a slow phone keeps
the request open). Keep them small, and never download them for visitors who don't scroll to them. Background:
[backlog.md](backlog.md) → T1, T2.

| Clip | File | Size |
|---|---|---|
| Search a topic | `public/media/search-a-topic.v2.mp4` (+ `.webp` poster) | 144 KB (+ 21 KB) |
| Filters and Quick View | `public/media/real-outcomes.v2.mp4` (+ `.webp` poster) | 92 KB (+ 27 KB) |
| Ask Cora | `public/media/overthinking-it.v2.mp4` (+ `.webp` poster) | 131 KB (+ 28 KB) |

Before T2 the three clips were 1.97 MB (1080×1080), and a 5.6 MB background video played behind the hero (removed in
T1: the hero is a CSS gradient). Background videos suit marketing landing pages, not an app's home page: don't add one
back.

## How they are played (`src/components/OptimizedVideo.tsx`)

- `preload="none"` and **no `autoPlay`**: `autoPlay` makes browsers download the whole file at once, visible or not.
- An `IntersectionObserver` plays the clip when it comes within 200 px of the viewport and pauses it when it leaves.
  Muted, looping, `playsInline` (iOS opens other videos full screen).
- The poster is shown until the clip plays. Visitors with `prefers-reduced-motion: reduce` get the poster and the
  player controls instead of playback; so does anyone whose browser refuses to start the clip (`NotAllowedError`, e.g.
  iOS low-power mode).
- `width`/`height` attributes (the clip's pixel size) reserve the box before anything loads: no layout shift.
- The `alt` prop is the video's accessible name (`aria-label`) and its fallback text.

## Encoding

`bash scripts/encode-video.sh <master> <name> <version> [poster time s] [size px]` writes
`public/media/<name>.v<version>.mp4` and `.webp`:

- 800×800: the clips are shown at up to 400 CSS px, so 800 px covers 2× screens. Going higher only adds bytes.
- H.264 High, CRF 28, `-preset slow`, yuv420p: plays everywhere. For screen recordings, CRF 28 is indistinguishable
  from the source at display size (compared frame by frame). WebM/AV1 variants would save another ~20 % of a few
  hundred KB; not worth a second source per clip.
- No audio track (`-an`): the clips play muted. Metadata stripped. `+faststart`: the index comes first, so playback
  starts before the download ends.
- Poster: WebP, quality 75, at the poster time (default 3 s). The clips fade in, so the first frame is partly blank;
  pick a moment that shows the whole scene, since reduced-motion visitors see only the poster.

Targets: under 200 KB per clip, under 40 KB per poster, under 10 s per clip.

## Changing a clip

Files in `public/media/` are served with `Cache-Control: public, max-age=31536000, immutable` (`next.config.ts` →
`headers()`; backlog T3): browsers keep them for a year without asking. So **an existing file must never change**:
browsers that cached it would keep the old one. `src/config/static-assets.test.ts` enforces this: it lists every
published file with its SHA-256 and fails if one is changed, added or removed without updating the list. To replace a clip:

1. Encode the new master with the **next version number** (`scripts/encode-video.sh` refuses to overwrite).
2. Point `src/app/page.tsx` (and `DEMO_VIDEOS` in `src/app/page.test.tsx`) at the new `src` and `poster`.
3. Delete the old version's files.
4. Update `PUBLISHED_MEDIA` in `src/config/static-assets.test.ts` (`sha256sum public/media/*`).

Masters (full-quality originals) are not kept in the repo. The masters of the current clips are the pre-T2
`public/search-a-topic.mp4`, `public/real-outcomes.mp4` and `public/overthinking-it.mp4` in git history.
