import { type ReactNode, useEffect, useRef, useState } from 'react'
import { rem, ungrown } from '@/lib/app/grow'
import { anyOf, type Move, SMALL, TRICKS } from '@/lib/app/winter/moves'
import {
  bare,
  CHICK,
  FINE,
  HANDS_UP,
  HEAD_ROWS,
  type Look,
  PENGUIN,
  PINE,
  SLIDING,
  snowman,
  STAR,
} from '@/lib/app/winter/winter-art'
import { addTarget, toss } from '@/lib/app/winter/snow-bits'
import { addLedge } from '@/lib/app/winter/snow-land'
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
  onTouch?: () => void
  onEnter?: () => void
}

function Figure({ children, live, trick, lively, onTouch, onEnter }: FigureProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const play = ({ frames, ms }: Move) =>
    ref.current?.animate?.(frames, { duration: ms, easing: 'ease-in-out' })
  const box = () => ref.current?.getBoundingClientRect()
  const hit = () => {
    const at = box()
    if (at) toss(at.left + at.width / 2, at.top + at.height / 3, 8)
    if (trick || !onTouch) play(trick ?? anyOf(TRICKS))
    onTouch?.()
  }
  useEffect(() => (live ? addTarget({ box, hit }) : undefined))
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
      onClick={live ? hit : undefined}
      onPointerEnter={live ? onEnter : undefined}
      className={cn('relative block', live ? 'pointer-events-auto' : 'pointer-events-none')}
    >
      {children}
    </button>
  )
}

const SWAY: Move = {
  ms: 900,
  frames: [0, -2, 2, -1, 1, 0].map((x) => ({
    transform: `translateX(${x}px)`,
  })),
}

const STANDS = 'motion-safe:transition-[translate] motion-safe:duration-500'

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
    <div ref={box} data-stands className={cn(STANDS, className)}>
      <Figure lively live={live}>
        <Sprite rows={snowman(look)} className="edged" />
      </Figure>
    </div>
  )
}

export function Chick({ live, className }: LiveProps) {
  const { box, look } = useLook(live)
  return (
    <div ref={box} data-stands className={cn(STANDS, className)}>
      <Figure lively live={live}>
        <Sprite
          rows={CHICK}
          fills={{ n: 'var(--snow-chick)' }}
          className={cn('edged', look === 'right' && '-scale-x-100')}
        />
      </Figure>
    </div>
  )
}

function useSeen(live: boolean) {
  const box = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (!live || !box.current) return
    const io = new IntersectionObserver(([at]) => {
      if (!at.isIntersecting) return
      setSeen(true)
      io.disconnect()
    })
    io.observe(box.current)
    return () => io.disconnect()
  }, [live])
  return { box, seen }
}

const SLIDE = 2400

export function Slider({ live, className }: LiveProps) {
  const { box, seen } = useSeen(live)
  const [trips, setTrips] = useState(0)
  const [lying, setLying] = useState(false)
  const back = trips % 2 === 1
  const slide = () => {
    if (lying) return
    setTrips((n) => n + 1)
    setLying(true)
  }
  useEffect(() => {
    if (!lying) return
    const up = setTimeout(() => setLying(false), SLIDE)
    return () => clearTimeout(up)
  }, [lying])
  const [greeted, setGreeted] = useState(false)
  if (seen && !greeted) {
    setGreeted(true)
    slide()
  }
  return (
    <div
      ref={box}
      data-stands
      data-walks={lying || undefined}
      className={cn(
        className,
        'motion-safe:transition-[left] motion-safe:duration-[2400ms] motion-safe:ease-out',
        back ? 'left-[calc(40%+14vw)]' : 'left-[40%]',
      )}
    >
      <Figure live={live} onTouch={slide}>
        <Sprite
          rows={lying ? SLIDING : PENGUIN}
          className={cn('edged', lying && !back && '-scale-x-100')}
        />
      </Figure>
    </div>
  )
}

const BUILD = 1600
const MAN = snowman('left')
const APART = 46

export function Builder({ live, className }: LiveProps) {
  const { box, seen } = useSeen(live)
  const [built, setBuilt] = useState(!live)
  useEffect(() => {
    if (!seen) return
    const lift = setTimeout(() => setBuilt(true), BUILD)
    return () => clearTimeout(lift)
  }, [seen])
  const bodyRows = MAN.length - HEAD_ROWS
  const held = PENGUIN.length - bodyRows
  return (
    <div ref={box} data-stands className={cn(STANDS, className)}>
      <Figure live={live} onTouch={() => setBuilt((b) => !b)}>
        <span className="flex items-end" style={{ gap: rem(APART - MAN[0].length * FINE) }}>
          <Sprite rows={built ? PENGUIN : HANDS_UP} className="edged -scale-x-100" />
          <span className="relative block">
            <Sprite rows={MAN.slice(HEAD_ROWS)} className="edged" />
            <span
              className="absolute bottom-full left-0 motion-safe:transition-transform motion-safe:duration-700"
              style={{
                transform: built ? 'none' : `translate(${rem(-APART)}, ${rem(-held * FINE)})`,
              }}
            >
              <Sprite rows={MAN.slice(0, HEAD_ROWS)} className="edged" />
            </span>
          </span>
        </span>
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

const FLAKE = 2

export function Pine({ live, className }: LiveProps) {
  const [white, setWhite] = useState(PINE.length)
  const el = useRef<HTMLDivElement>(null)
  const full = white >= PINE.length
  useEffect(() => {
    if (full || !live) return
    const box = () => (el.current ? ungrown(el.current.getBoundingClientRect()) : undefined)
    return addLedge({
      boxed: false,
      box,
      depth: () => white * FINE,
      land: () => setWhite((w) => w + FLAKE),
      missing: () => (PINE.length - white) * 3,
      gap: () => (0.3 + Math.random() * 0.4) * (box()?.width ?? 0),
    })
  }, [full, live, white])
  const shake = () => setWhite(0)
  const enter = () => {
    const at = el.current?.getBoundingClientRect()
    if (!full || !at) return
    toss(at.left + at.width / 2, at.top + at.height / 2, 9)
    shake()
  }
  return (
    <div ref={el} data-stands className={cn(STANDS, className)}>
      <Figure live={live} trick={SWAY} onTouch={shake} onEnter={enter}>
        <Sprite
          className="edged"
          rows={full ? PINE : [...PINE.slice(0, white), ...bare(PINE.slice(white))]}
        />
        <Lights bulbs={BULBS} size={[PINE[0].length, PINE.length]} live={live} />
        <span
          className="absolute"
          style={{
            left: rem(((PINE[0].length - STAR[0].length) / 2) * FINE),
            top: rem(-3 * FINE),
          }}
        >
          <Sprite rows={STAR} />
        </span>
      </Figure>
    </div>
  )
}
