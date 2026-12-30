import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { listenTips, type OpenTip, WORDS_ID } from '@/lib/app/tip-events'
import { placeTip } from '@/lib/app/tip-place'
import { isLabel } from '@/lib/stats/tip'
import { TipBody } from './tip-body'

function settle(node: HTMLElement, { at, tip, point }: OpenTip) {
  node.style.left = node.style.top = '0px'
  const origin = node.getBoundingClientRect()
  const target = at.getBoundingClientRect()
  const view = { width: document.documentElement.clientWidth, height: window.innerHeight }
  const bubble = { width: node.offsetWidth, height: node.offsetHeight }
  const spot = placeTip({ target, bubble, view, point, beside: !isLabel(tip) })
  node.style.left = `${spot.left - origin.left}px`
  node.style.top = `${spot.top - origin.top}px`
  node.dataset.side = spot.side
  const gone =
    target.bottom < 0 || target.top > view.height || target.right < 0 || target.left > view.width
  node.style.visibility = gone ? 'hidden' : ''
}

const themeOf = (at: Element) =>
  at.closest<HTMLElement>('[data-tip-theme]')?.dataset.tipTheme ??
  document.documentElement.dataset.game

function Bubble({ open }: { open: OpenTip }) {
  const node = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => settle(node.current!, open), [open])
  return (
    <div
      ref={node}
      role="tooltip"
      data-tip-theme={themeOf(open.at)}
      data-warm={open.warm || undefined}
      className="tip-scope no-print fixed z-50 w-max"
    >
      <TipBody tip={open.tip} />
    </div>
  )
}

/** One bubble for the whole page: anything with `tipOn` shows it on hover, focus, tap or hold. */
export function TipLayer() {
  const [open, setOpen] = useState<OpenTip>()
  const words = useRef<HTMLSpanElement>(null)
  useEffect(() => listenTips(setOpen, words.current!), [])
  return (
    <>
      <span ref={words} id={WORDS_ID} hidden />
      {open &&
        createPortal(<Bubble open={open} />, open.at.closest('dialog[open]') ?? document.body)}
    </>
  )
}
