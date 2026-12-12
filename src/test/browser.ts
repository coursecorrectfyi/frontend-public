/**
 * Browser APIs that jsdom does not implement, installed by setup.ts for jsdom test files.
 *
 * matchMedia answers every query with `false` by default, which makes MUI's useMediaQuery report
 * a desktop viewport. Use setMediaQueryMatcher() to simulate other viewports:
 *
 *   setMediaQueryMatcher(query => query.includes('max-width'))   // "mobile"
 *
 * IntersectionObserver records what it observes; setIntersecting(element, true) simulates scrolling it into view.
 */
type Matcher = (query: string) => boolean

let matcher: Matcher = () => false
let patchedRect = false

export function setMediaQueryMatcher(next: Matcher) {
  matcher = next
}

class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
}

/** IntersectionObservers currently observing something (reset before each test). */
const intersectionObservers = new Set<FakeIntersectionObserver>()

/** Records what it observes; nothing intersects until a test says so with setIntersecting(). */
class FakeIntersectionObserver {
  readonly targets = new Set<Element>()
  readonly root = null
  readonly rootMargin: string
  readonly thresholds: number[]

  constructor(
    readonly callback: IntersectionObserverCallback,
    options: IntersectionObserverInit = {},
  ) {
    this.rootMargin = options.rootMargin ?? '0px'
    this.thresholds = [options.threshold ?? 0].flat()
  }

  observe(target: Element) {
    this.targets.add(target)
    intersectionObservers.add(this)
  }

  unobserve(target: Element) {
    this.targets.delete(target)
    if (this.targets.size === 0) intersectionObservers.delete(this)
  }

  disconnect() {
    this.targets.clear()
    intersectionObservers.delete(this)
  }

  takeRecords() {
    return []
  }
}

/**
 * Simulates `target` entering (true) or leaving (false) the viewport: calls every IntersectionObserver that observes
 * it, and returns how many did (0: nobody watches it, e.g. after disconnect()). Wrap it in `act()` when the callback
 * updates React state.
 */
export function setIntersecting(target: Element, isIntersecting: boolean): number {
  const watching = [...intersectionObservers].filter(observer => observer.targets.has(target))
  for (const observer of watching) {
    const rect = target.getBoundingClientRect()
    const entry = {
      target,
      isIntersecting,
      intersectionRatio: isIntersecting ? 1 : 0,
      boundingClientRect: rect,
      intersectionRect: rect,
      rootBounds: null,
      time: performance.now(),
    } as IntersectionObserverEntry
    observer.callback([entry], observer as unknown as IntersectionObserver)
  }
  return watching.length
}

/** The IntersectionObservers watching `target`, to assert their options (e.g. rootMargin). */
export function observersOf(target: Element): Array<Pick<IntersectionObserver, 'rootMargin' | 'thresholds'>> {
  return [...intersectionObservers].filter(observer => observer.targets.has(target))
}

export function installBrowserPolyfills() {
  matcher = () => false

  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: matcher(query),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  })

  if (!('ResizeObserver' in window)) {
    Object.defineProperty(window, 'ResizeObserver', { configurable: true, writable: true, value: NoopObserver })
  }
  intersectionObservers.clear()
  Object.defineProperty(window, 'IntersectionObserver', { configurable: true, writable: true, value: FakeIntersectionObserver })

  // react-resizable-panels (SplitViewLayout) decides whether a pointerdown grabbed a resize handle by comparing the
  // pointer position with the handle's bounding box, then calls preventDefault() + stopImmediatePropagation().
  // In jsdom every box is 0×0 at (0,0), so EVERY click "hits" the handle and focus/clicks elsewhere break.
  // Put handles off-screen, as a click away from the handle would be in a real browser.
  if (!patchedRect) {
    const originalRect = Element.prototype.getBoundingClientRect
    Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
      if (this instanceof HTMLElement && this.hasAttribute('data-panel-resize-handle-id')) {
        return DOMRect.fromRect({ x: -10_000, y: -10_000, width: 6, height: 100 })
      }
      return originalRect.call(this)
    }
    patchedRect = true
  }

  // jsdom logs "Not implemented" errors for these. Media elements don't play in jsdom: play() resolves, pause() does
  // nothing; spy on them to assert calls (`vi.spyOn(HTMLMediaElement.prototype, 'play')`).
  Element.prototype.scrollIntoView = function scrollIntoView() {}
  window.scrollTo = (() => {}) as typeof window.scrollTo
  HTMLMediaElement.prototype.play = function play() {
    return Promise.resolve()
  }
  HTMLMediaElement.prototype.pause = function pause() {}
}
