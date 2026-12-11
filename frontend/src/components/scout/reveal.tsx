import { useCallback } from 'react'

// Panels rise and fade in once: on the page's first render and when first scrolled into view. Never again on refetch or filter change.
// Visible batches are staggered; the intro holds them back until it lifts (holdReveals).
let hold = 0
let timer = 0
const queue: HTMLElement[] = []

function flush() {
  clearTimeout(timer)
  const wait = hold - performance.now()
  if (wait > 0) {
    timer = window.setTimeout(flush, wait)
    return
  }
  queue.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
  queue.forEach((el, i) => {
    el.style.setProperty('--rv-d', `${Math.min(i, 8) * 50}ms`)
    el.setAttribute('data-in', '')
  })
  queue.length = 0
}

/** Delay every reveal until `until` (performance.now() time); 0 releases them now. */
export function holdReveals(until: number) {
  hold = until
  if (queue.length) flush()
}

const io =
  typeof IntersectionObserver === 'undefined'
    ? undefined
    : new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue
            io?.unobserve(e.target)
            queue.push(e.target as HTMLElement)
          }
          flush()
        },
        { rootMargin: '0px 0px -5% 0px' },
      )

/** Spread on a panel: `<div {...useReveal()}>`. The data attributes survive re-renders, so a refetch never replays it. */
export function useReveal() {
  const ref = useCallback((el: HTMLElement | null) => {
    if (!el || el.hasAttribute('data-in')) return
    if (io) io.observe(el)
    else el.setAttribute('data-in', '')
  }, [])
  return { ref, 'data-rv': '' } as const
}
