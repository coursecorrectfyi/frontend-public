import { act, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { observersOf, setIntersecting, setMediaQueryMatcher } from '@/test/browser'
import { renderWithProviders } from '@/test/render'
import OptimizedVideo, { PLAY_AHEAD_MARGIN, REDUCED_MOTION_QUERY } from './OptimizedVideo'

// Demo clips cost egress (and Cloud Run time) per download, so they must not load before they are about to be seen
// (docs/backlog.md → T2, docs/video-optimization.md).

const ALT = 'Searching a topic'

function renderClip() {
  renderWithProviders(
    <OptimizedVideo src="/media/search-a-topic.v2.mp4" poster="/media/search-a-topic.v2.webp" alt={ALT} width={800} height={800} />,
  )
  return screen.getByLabelText(ALT) as HTMLVideoElement
}

describe('OptimizedVideo', () => {
  it('downloads nothing up front: no autoplay, preload="none", a poster and a reserved box', () => {
    const video = renderClip()
    expect(video.tagName).toBe('VIDEO')
    expect(video.autoplay, 'autoplay makes browsers download at once').toBe(false)
    expect(video).toHaveAttribute('preload', 'none')
    expect(video).toHaveAttribute('poster', '/media/search-a-topic.v2.webp')
    expect(video).toHaveAttribute('width', '800')
    expect(video).toHaveAttribute('height', '800')
    expect(video.querySelector('source')).toHaveAttribute('src', '/media/search-a-topic.v2.mp4')
    expect(video.querySelector('source')).toHaveAttribute('type', 'video/mp4')
  })

  it('plays like a GIF: muted, looping, inline, without controls', () => {
    const video = renderClip()
    expect(video.muted).toBe(true)
    expect(video.loop).toBe(true)
    expect(video).toHaveAttribute('playsinline') // iOS would otherwise open it full screen
    expect(video).not.toHaveAttribute('controls')
  })

  it('is named by its alt text', () => {
    expect(renderClip()).toHaveAccessibleName(ALT)
  })

  it('plays shortly before it scrolls into view and pauses when it leaves', () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play')
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause')
    const video = renderClip()
    expect(play).not.toHaveBeenCalled()
    expect(observersOf(video).map(o => o.rootMargin)).toEqual([PLAY_AHEAD_MARGIN])
    expect(parseFloat(PLAY_AHEAD_MARGIN), 'starts before the clip is on screen').toBeGreaterThan(0)

    act(() => void setIntersecting(video, true))
    expect(play).toHaveBeenCalledTimes(1)
    expect(video.muted, 'muted when play() is called (required to start without a click)').toBe(true)

    act(() => void setIntersecting(video, false))
    expect(pause).toHaveBeenCalledTimes(1)

    act(() => void setIntersecting(video, true))
    expect(play).toHaveBeenCalledTimes(2)
  })

  it('stops watching the viewport when it unmounts', () => {
    renderWithProviders(<OptimizedVideo src="/media/x.v1.mp4" poster="/media/x.v1.webp" alt={ALT} width={800} height={800} />).unmount()
    // Nothing left to notify: the observer was disconnected.
    const detached = document.createElement('video')
    expect(setIntersecting(detached, true)).toBe(0)
  })

  it('never plays for visitors who prefer reduced motion, and gives them the controls instead', () => {
    setMediaQueryMatcher(query => query === REDUCED_MOTION_QUERY)
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play')
    const video = renderClip()
    expect(observersOf(video)).toEqual([])
    expect(setIntersecting(video, true)).toBe(0)
    expect(play).not.toHaveBeenCalled()
    expect(video).toHaveAttribute('controls')
  })

  it('shows the controls when the browser refuses to start it (e.g. iOS low-power mode)', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new DOMException('refused', 'NotAllowedError'))
    const video = renderClip()
    act(() => void setIntersecting(video, true))
    await waitFor(() => expect(video).toHaveAttribute('controls'))
  })

  it('keeps the controls hidden when a start is only interrupted by scrolling past', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new DOMException('interrupted', 'AbortError'))
    const video = renderClip()
    act(() => void setIntersecting(video, true))
    await act(async () => {
      await play.mock.results[0].value.catch(() => {})
    })
    expect(video).not.toHaveAttribute('controls')
  })

  it('plays right away in browsers without IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play')
    renderClip()
    expect(play).toHaveBeenCalledTimes(1)
  })

  it('gets its dark-mode shadow from a CSS rule, the same markup in both schemes (no hydration mismatch)', () => {
    const video = renderClip()
    const rules = [...document.styleSheets].flatMap(sheet => [...sheet.cssRules].map(rule => rule.cssText))
    const ownClass = [...video.classList].find(c => rules.some(r => r.includes(`.${c}`) && r.includes('box-shadow')))
    expect(ownClass).toBeDefined()
    const own = rules.filter(r => r.includes(`.${ownClass}`))
    expect(own.some(r => /data-mui-color-scheme="dark"/.test(r) && r.includes('rgba(0,0,0,0.3)'))).toBe(true)
  })
})
