'use client';

import { useMediaQuery } from '@mui/material';
import { styled, type SxProps, type Theme } from '@mui/material/styles';
import { useEffect, useRef, useState } from 'react';

/** Start playing (and so downloading) a little before the clip scrolls into view, so it's running when it appears. */
export const PLAY_AHEAD_MARGIN = '200px';

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

// A styled <video>, not <Box component="video">: Box would turn `width`/`height` into CSS instead of the attributes
// that give the element its aspect ratio before the clip is loaded.
const Video = styled('video')(({ theme }) => ({
  width: '100%',
  height: 'auto',
  borderRadius: theme.shape.borderRadius,
  boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
  // A CSS rule for the dark scheme, not `theme.palette.mode`: the server renders the light scheme, so a mode check
  // here would give dark-mode visitors the light shadow (a hydration mismatch React doesn't repair).
  ...theme.applyStyles('dark', { boxShadow: '0 4px 12px rgba(0,0,0,0.3)' }),
}));

interface OptimizedVideoProps {
  /** MP4 (H.264) under /media/, versioned: files there are cached as immutable (docs/video-optimization.md). */
  src: string;
  /** Still frame shown until the clip plays, and instead of it for visitors who prefer reduced motion. */
  poster: string;
  /** What the clip shows; the video's accessible name. */
  alt: string;
  /** Intrinsic size of the clip: reserves its box before anything is downloaded (no layout shift). */
  width: number;
  height: number;
  maxWidth?: number | string;
  sx?: SxProps<Theme>;
}

/**
 * A short, silent, looping demo clip used like an animated GIF, that costs nothing until it is about to be seen:
 * `preload="none"` (no `autoPlay`, which would make browsers download it at once), played while it is in or near the
 * viewport and paused when it leaves. Visitors who prefer reduced motion get the poster and the player controls
 * instead; so does anyone whose browser refuses to start it (e.g. iOS low-power mode).
 */
export default function OptimizedVideo({ src, poster, alt, width, height, maxWidth = 400, sx }: OptimizedVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const [playRefused, setPlayRefused] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (reducedMotion) {
      video.pause();
      return;
    }

    const play = () => {
      video.muted = true; // browsers only start a video without a click when it is muted
      video.play()?.catch((error: unknown) => {
        // AbortError: paused again before it started (scrolled past quickly), not a refusal.
        if (error instanceof DOMException && error.name === 'NotAllowedError') setPlayRefused(true);
      });
    };

    if (typeof IntersectionObserver === 'undefined') {
      play();
      return;
    }
    const observer = new IntersectionObserver(
      entries => {
        const entry = entries[entries.length - 1];
        if (entry.isIntersecting) play();
        else video.pause();
      },
      { rootMargin: PLAY_AHEAD_MARGIN },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [reducedMotion]);

  return (
    <Video
      ref={ref}
      muted
      loop
      playsInline
      preload="none"
      poster={poster}
      width={width}
      height={height}
      aria-label={alt}
      controls={reducedMotion || playRefused}
      sx={[{ maxWidth }, ...(Array.isArray(sx) ? sx : [sx])]}
    >
      <source src={src} type="video/mp4" />
      {alt}
    </Video>
  );
}
