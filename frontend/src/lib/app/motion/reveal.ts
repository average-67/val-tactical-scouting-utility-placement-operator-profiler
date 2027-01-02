import { stillMotion } from '@/lib/app/motion/motion'
const CARD =
  ':is(.bg-card.rounded-lg:not(.chip-in), .reveal, :is(h2, h3):not(.bg-card.rounded-lg *)):not(.reveal *):not(.in)'
const TOP_CARD = '.bg-card.rounded-lg'
const MAX_HOLD_MS = 600
const HEAD = '[data-head]'
const MOVES = ['rise', 'grows']
const pageTurns = () => document.documentElement.dataset.change === 'page'
const MAX_STEP = 5
const RISE_MS = MAX_STEP * 50 + 260 + 700

type Busy = { isFetching: () => number; subscribe: (fn: () => void) => void }

function withSnow(card: HTMLElement) {
  const tile = card.matches(TOP_CARD) && card.closest('[data-tile], [data-page-head]')
  if (!tile || tile.querySelector(`${TOP_CARD}.in`)) return [card]
  return [card, ...tile.querySelectorAll<HTMLElement>(':scope > [data-snow]')]
}

export function startReveal(busy: Busy, root: HTMLElement = document.body) {
  if (stillMotion() || !('IntersectionObserver' in window)) return
  const rising = document.documentElement.classList
  rising.add('rv')
  const held = new Set<HTMLElement>()
  const heldOnce = new WeakSet<HTMLElement>()
  const shown = new WeakSet<HTMLElement>()
  let page = location.pathname
  let holdTimer: number | undefined
  const release = () => {
    clearTimeout(holdTimer)
    holdTimer = undefined
    const cards = [...held]
      .filter((c) => c.isConnected)
      .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    held.clear()
    cards.forEach((c) => io.observe(c))
  }
  const io = new IntersectionObserver(
    (entries) => {
      let batch = 0
      for (const e of entries) {
        if (!e.isIntersecting) continue
        const card = e.target as HTMLElement
        io.unobserve(card)
        if (busy.isFetching() > 0 && !heldOnce.has(card) && !card.matches(HEAD) && !pageTurns()) {
          held.add(card)
          heldOnce.add(card)
          holdTimer ??= window.setTimeout(release, MAX_HOLD_MS)
          continue
        }
        const turn = String(Math.min(batch++, MAX_STEP))
        for (const el of withSnow(card)) el.style.setProperty('--i', turn)
        card.classList.add('in', ...(pageTurns() ? ['grows'] : MOVES))
        shown.add(card)
        window.setTimeout(() => card.classList.remove(...MOVES), RISE_MS)
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  )
  const watch = (card: HTMLElement) => {
    if (shown.has(card) || !rising.contains('rv')) card.classList.add('in')
    else io.observe(card)
  }
  const stopRise = () => {
    rising.remove('rv')
    document
      .querySelectorAll(':is(.rise, .grows)')
      .forEach((card) => card.classList.remove(...MOVES))
  }
  for (const type of ['pointerup', 'click', 'keydown'])
    document.addEventListener(type, stopRise, true)
  busy.subscribe(() => {
    if (held.size > 0 && busy.isFetching() === 0)
      queueMicrotask(() => busy.isFetching() === 0 && release())
  })
  const cardsIn = (n: Node) =>
    n instanceof HTMLElement
      ? [...(n.matches(CARD) ? [n] : []), ...n.querySelectorAll<HTMLElement>(CARD)]
      : []
  const OBSERVABLE = ':is(.bg-card.rounded-lg, .reveal)'
  const anyIn = (n: Node) =>
    n instanceof HTMLElement ? [n, ...n.querySelectorAll<HTMLElement>(OBSERVABLE)] : []
  cardsIn(root).forEach((c) => io.observe(c))
  new MutationObserver((records) => {
    if (location.pathname !== page) {
      page = location.pathname
      rising.add('rv')
    }
    for (const r of records) {
      if (r.type === 'attributes') {
        if (r.target instanceof HTMLElement && r.target.matches(CARD) && !held.has(r.target))
          watch(r.target)
        continue
      }
      r.removedNodes.forEach((n) => anyIn(n).forEach((c) => (io.unobserve(c), held.delete(c))))
      r.addedNodes.forEach((n) => cardsIn(n).forEach((c) => held.has(c) || watch(c)))
    }
  }).observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class'],
  })
  return io
}
