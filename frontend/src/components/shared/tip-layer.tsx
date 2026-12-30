import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'
import { bubbleOf, OPEN_DELAY_MS } from './hint'

type Bubble = { text: string; x: number; y: number; below: boolean }

const HALF = 160 // half of the widest bubble
const ROOM = 96 // under this much space above the row the bubble goes below it
const GAP = 8
const ID = 'tip-bubble'

const textOf = ({ dataset }: HTMLElement | SVGElement) => dataset.tip ?? dataset.count

/** The nearest element with a `data-tip`, unless something in between opens a bubble of its own. */
export function tipOf(target: EventTarget | null) {
  if (!(target instanceof Element)) return null
  const row = target.closest<HTMLElement | SVGElement>('[data-tip]')
  const share = target.closest<HTMLElement>('[data-count]')
  const at = share && !row?.dataset.tip?.includes(share.dataset.count!) ? share : row
  const own = target.closest('[data-state]')
  return at && textOf(at) && !(own && own !== at && at.contains(own)) ? at : null
}

function placed(at: Element, x: number): Bubble {
  const box = at.getBoundingClientRect()
  const below = box.top < ROOM
  const edge = Math.min(HALF + 12, innerWidth / 2)
  return {
    text: textOf(at as HTMLElement)!,
    x: Math.min(Math.max(x, edge), innerWidth - edge),
    y: below ? box.bottom + GAP : box.top - GAP,
    below,
  }
}

/** One bubble for the whole page: any row, table cell or chart mark with `data-tip` shows its text on hover, touch or focus. */
export function TipLayer() {
  const [tip, setTip] = useState<Bubble>()
  useEffect(() => {
    let on: Element | null = null
    let described: Element | null = null
    let timer = 0
    const show = (at: Element | null, x: number, wait: number) => {
      if (at === on) return
      if (described?.getAttribute('aria-describedby') === ID)
        described.removeAttribute('aria-describedby')
      described = null
      on = at
      window.clearTimeout(timer)
      if (!at) return setTip(undefined)
      timer = window.setTimeout(() => at.isConnected && setTip(placed(at, x)), wait)
    }
    const over = (e: PointerEvent) =>
      show(tipOf(e.target), e.clientX, e.pointerType === 'mouse' ? OPEN_DELAY_MS : 0)
    const focus = (e: FocusEvent) => {
      const at = tipOf(e.target)
      const focused = e.target as Element
      if (!at || !focused.matches(':focus-visible')) return
      const box = at.getBoundingClientRect()
      show(at, box.left + box.width / 2, 0)
      described = focused
      if (!focused.hasAttribute('aria-describedby')) focused.setAttribute('aria-describedby', ID)
    }
    const hide = () => show(null, 0, 0)
    const scroll = () => {
      if (!on || !described) return hide()
      const box = on.getBoundingClientRect()
      setTip(placed(on, box.left + box.width / 2))
    }
    const leave = (e: PointerEvent) => e.pointerType !== 'touch' && hide()
    const blur = (e: FocusEvent) => tipOf(e.target) === on && hide()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && hide()
    document.addEventListener('pointerover', over)
    document.addEventListener('focusin', focus)
    document.addEventListener('focusout', blur)
    document.addEventListener('keydown', key)
    document.addEventListener('scroll', scroll, { capture: true, passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('pointerover', over)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('focusout', blur)
      document.removeEventListener('keydown', key)
      document.removeEventListener('scroll', scroll, { capture: true })
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [])
  if (!tip) return null
  return createPortal(
    <div
      id={ID}
      role="tooltip"
      className={cn(bubbleOf(tip.text), 'no-print pointer-events-none fixed w-max')}
      style={{ left: tip.x, top: tip.y, translate: `-50% ${tip.below ? '0' : '-100%'}` }}
    >
      {tip.text}
    </div>,
    document.body,
  )
}
