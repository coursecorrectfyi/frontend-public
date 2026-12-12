#!/usr/bin/env bash
# Encodes a home page demo clip for the web (see docs/video-optimization.md):
#   bash scripts/encode-video.sh <master video> <name> <version> [poster time in s, default 3] [size in px, default 800]
#   bash scripts/encode-video.sh ~/masters/search-a-topic.mp4 search-a-topic 2
# writes public/media/<name>.v<version>.mp4 (H.264, no audio, faststart) and public/media/<name>.v<version>.webp (poster).
#
# Files in public/media/ are served as immutable (cached for a year), so an existing file must never change: a new
# encoding always gets a new version number, and the page is pointed at the new names. Masters (the full-quality
# originals) are not kept in the repo; the first masters are in git history as public/*.mp4.
set -euo pipefail

if [[ $# -lt 3 ]]; then
  sed -n '2,4p' "$0" >&2
  exit 2
fi
master="$1" name="$2" version="$3" poster_at="${4:-3}" size="${5:-800}"
[[ "$version" =~ ^[0-9]+$ ]] || { echo "version must be a number, got '$version'" >&2; exit 2; }
[[ -f "$master" ]] || { echo "no such file: $master" >&2; exit 2; }

out_dir="$(cd "$(dirname "$0")/.." && pwd)/public/media"
base="$out_dir/$name.v$version"
mkdir -p "$out_dir"
for f in "$base.mp4" "$base.webp"; do
  [[ -e "$f" ]] && { echo "$f exists: files in public/media are immutable, use a new version number" >&2; exit 1; }
done

# Square clips shown at <= 400 CSS px: 800 px covers 2x screens. CRF 28 is visually lossless at that size for screen
# recordings; -an drops audio (the clips play muted), -map_metadata -1 drops encoder tags, +faststart puts the index
# first so playback starts before the download ends.
ffmpeg -v error -i "$master" -an -map_metadata -1 \
  -vf "scale=${size}:${size}:flags=lanczos" \
  -c:v libx264 -preset slow -crf 28 -profile:v high -pix_fmt yuv420p -movflags +faststart \
  "$base.mp4"

# Poster: shown before the clip plays and, for visitors who prefer reduced motion, instead of it. Pick a moment that
# shows the whole scene (the clips fade in, so the first frame is partly blank).
ffmpeg -v error -ss "$poster_at" -i "$master" -frames:v 1 -vf "scale=${size}:${size}:flags=lanczos" \
  -c:v libwebp -quality 75 "$base.webp"

ls -l "$base.mp4" "$base.webp"
