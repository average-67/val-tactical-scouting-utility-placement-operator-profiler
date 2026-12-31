import { type ReactNode, useEffect, useRef, useState } from 'react'
import { anyOf, type Move, SMALL, TRICKS } from '@/lib/app/winter/moves'
import { FINE, type Look, PENGUIN, PINE, snowman, STAR } from '@/lib/app/winter/winter-art'
import { useNotice } from '@/hooks/screen/use-notice'
import { cn } from '@/lib/utils'
import { type Bulb, Lights } from './lights'
import { Sprite } from './sprite'

const AHEAD = 60
const OFTEN = 0.35

type FigureProps = {
  children: ReactNode
  live: boolean
  trick?: Move
  lively?: boolean
}

function Figure({ children, live, trick, lively }: FigureProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const play = ({ frames, ms }: Move) =>
    ref.current?.animate?.(frames, { duration: ms, easing: 'ease-in-out' })
  const clicks = useNotice((s) => s.clicks)
  const seen = useRef(clicks)
  useEffect(() => {
    if (seen.current === clicks) return
    seen.current = clicks
    if (live && lively && Math.random() < OFTEN && !ref.current?.getAnimations?.().length)
      play(anyOf(SMALL))
  }, [clicks, live, lively])
  return (
    <button
      ref={ref}
      type="button"
      aria-hidden
      tabIndex={-1}
      onClick={live ? () => play(trick ?? anyOf(TRICKS)) : undefined}
      className={cn('relative block', live ? 'pointer-events-auto' : 'pointer-events-none')}
    >
      {children}
    </button>
  )
}

const SWAY: Move = {
  ms: 900,
  frames: [0, -2, 2, -1, 1, 0].map((x) => ({ transform: `translateX(${x}px)` })),
}

type LiveProps = { live: boolean; className?: string }

function useLook(live: boolean) {
  const box = useRef<HTMLDivElement>(null)
  const [look, setLook] = useState<Look>('left')
  useEffect(() => {
    if (!live) return
    const watch = (e: PointerEvent) => {
      const at = box.current?.getBoundingClientRect()
      if (!at?.width) return
      const dx = e.clientX - at.left - at.width / 2
      setLook(Math.abs(dx) < AHEAD ? 'ahead' : dx < 0 ? 'left' : 'right')
    }
    addEventListener('pointermove', watch, { passive: true })
    return () => removeEventListener('pointermove', watch)
  }, [live])
  return { box, look }
}

export function Snowman({ live, className }: LiveProps) {
  const { box, look } = useLook(live)
  return (
    <div ref={box} className={className}>
      <Figure lively live={live}>
        <Sprite rows={snowman(look)} className="edged" />
      </Figure>
    </div>
  )
}

export function Penguin({ live, className }: LiveProps) {
  const { box, look } = useLook(live)
  return (
    <div ref={box} className={className}>
      <Figure lively live={live}>
        <Sprite rows={PENGUIN} className={cn('edged', look === 'right' && '-scale-x-100')} />
      </Figure>
    </div>
  )
}

const BULBS: Bulb[] = [
  [5, 3],
  [8, 3],
  [6, 6],
  [4, 7],
  [9, 7],
  [7, 9],
  [4, 10],
  [9, 11],
  [2, 12],
  [6, 12],
  [11, 12],
]

export function Pine({ live, className }: LiveProps) {
  return (
    <div className={className}>
      <Figure live={live} trick={SWAY}>
        <Sprite className="edged" rows={PINE} />
        <Lights bulbs={BULBS} size={[PINE[0].length, PINE.length]} live={live} />
        <span
          className="absolute"
          style={{ left: ((PINE[0].length - STAR[0].length) / 2) * FINE, top: -3 * FINE }}
        >
          <Sprite rows={STAR} />
        </span>
      </Figure>
    </div>
  )
}
