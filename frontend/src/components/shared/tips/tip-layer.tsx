import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { grown, ungrown } from '@/lib/app/grow'
import { listenTips, type OpenTip, WORDS_ID } from '@/lib/app/tips/tip-events'
import { placeTip, Side } from '@/lib/app/tips/tip-place'
import { inOneTile } from '@/lib/app/tips/tip-target'
import { isLabel } from '@/lib/stats/tip'
import { TipBody } from './tip-body'

function settle(node: HTMLElement, { at, tip, point, focus }: OpenTip) {
  const by = grown()
  const target = ungrown(at.getBoundingClientRect())
  const view = { width: document.documentElement.clientWidth / by, height: window.innerHeight / by }
  const bubble = { width: node.offsetWidth / by, height: node.offsetHeight / by }
  const spot = placeTip({
    target,
    focus: focus && ungrown(focus.getBoundingClientRect()),
    bubble,
    view,
    point: point && { x: point.x / by, y: point.y / by },
    beside: !isLabel(tip),
  })
  if (node.dataset.side !== spot.side) node.removeAttribute('data-glide')
  node.dataset.side = spot.side
  const now = ungrown(node.getBoundingClientRect())
  const moved = (getComputedStyle(node).translate || '').split(' ').map(Number.parseFloat)
  const down = spot.side === Side.above ? spot.top + bubble.height - now.bottom : spot.top - now.top
  const x = Math.round((spot.left - now.left) * by + (moved[0] || 0))
  const y = Math.round(down * by + (moved[1] || 0))
  node.style.translate = `${x}px ${y}px`
  const gone =
    target.bottom < 0 || target.top > view.height || target.right < 0 || target.left > view.width
  node.style.visibility = gone ? 'hidden' : ''
}

const themeOf = (at: Element) =>
  at.closest<HTMLElement>('[data-tip-theme]')?.dataset.tipTheme ??
  document.documentElement.dataset.game

const GLIDE =
  'motion-safe:data-glide:transition-[translate] motion-safe:data-glide:duration-(--dur-slow) motion-safe:data-glide:ease-(--ease)'

const inOneGraph = (a: Element, b: Element) =>
  a !== b && (a.parentElement === b.parentElement || inOneTile(a, b))

type BubbleProps = { open: OpenTip }

function Bubble({ open }: BubbleProps) {
  const node = useRef<HTMLDivElement>(null)
  const from = useRef<Element>(undefined)
  useLayoutEffect(() => {
    const last = from.current
    from.current = open.at
    node.current!.toggleAttribute('data-glide', !!last && inOneGraph(last, open.at))
    settle(node.current!, open)
    const placed = requestAnimationFrame(() => settle(node.current!, open))
    return () => cancelAnimationFrame(placed)
  }, [open])
  return (
    <div
      ref={node}
      role="tooltip"
      data-tip-theme={themeOf(open.at)}
      data-warm={open.warm || undefined}
      className={`tip-scope no-print fixed top-0 left-0 z-50 w-max data-[side=above]:top-auto data-[side=above]:bottom-0 ${GLIDE}`}
    >
      <TipBody tip={open.tip} />
    </div>
  )
}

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
