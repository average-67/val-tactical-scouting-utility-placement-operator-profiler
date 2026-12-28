import { type ReactNode, useEffect, useRef, useState } from 'react'
import { addTarget, toss } from '@/lib/app/snow-bits'
import { addLedge } from '@/lib/app/snow-land'
import { other } from '@/lib/app/hats'
import { thing, type Use } from '@/lib/app/things'
import {
  bare,
  COOL_PENGUIN,
  type Fills,
  FINE,
  light,
  type Look,
  PENGUIN,
  PINE,
  RAIN_PENGUIN,
  shade,
  YOUNG_PINE,
} from '@/lib/app/winter-art'
import { useNotice } from '@/hooks/use-notice'
import { useOutfit } from '@/hooks/use-outfit'
import { cn } from '@/lib/utils'
import { Dressed } from './dressed'
import { Sprite } from './sprite'

const AHEAD = 60 // px beside the snowman that he looks straight at
const FLAKE = 2 // rows of a tree that one flake covers

type FigureProps = {
  children: ReactNode
  live: boolean
  tip?: string
  /** clicked, or hit by a snowball */
  onHit?: () => void
  onEnter?: () => void
  jump: Keyframe[]
  bits: number
  /** hops a little at every click on the page */
  greets?: boolean
}

function Figure({ children, live, tip, onHit, onEnter, jump, bits, greets }: FigureProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const box = () => ref.current?.getBoundingClientRect()
  const hit = () => {
    const at = box()
    if (!at) return
    toss(at.left + at.width / 2, at.top + at.height / 3, bits)
    ref.current?.animate?.(jump, { duration: 900, easing: 'ease-in-out' })
    onHit?.()
  }
  useEffect(() => (live ? addTarget({ box, hit }) : undefined))
  const clicks = useNotice((s) => s.clicks)
  const seen = useRef(clicks)
  useEffect(() => {
    if (seen.current === clicks) return
    seen.current = clicks
    if (live && greets) ref.current?.animate?.(NOD, { duration: 420, easing: 'ease-out' })
  }, [clicks, live, greets])
  return (
    <button
      ref={ref}
      type="button"
      aria-hidden
      tabIndex={-1}
      data-tip={tip}
      onClick={live ? hit : undefined}
      onPointerEnter={live ? onEnter : undefined}
      className={cn('group relative block', live ? 'pointer-events-auto' : 'pointer-events-none')}
    >
      {children}
    </button>
  )
}

const HOP = [0, -7, -9, -7, 0, -2, 0].map((y) => ({ transform: `translateY(${y}px)` }))
const NOD = [0, -5, 0, -2, 0].map((y) => ({ transform: `translateY(${y}px)` }))
const SWAY = [0, -2, 2, -1, 1, 0].map((x) => ({ transform: `translateX(${x}px)` }))
// off its feet, over the snow on its belly, and back on foot
const SLIDE = [
  'none',
  'translate(-4px,-9px)',
  'translate(-14px,3px) rotate(-90deg)',
  'translate(-40px,3px) rotate(-90deg)',
  'translate(-44px,3px) rotate(-90deg)',
  'translate(-42px,-3px)',
  'translate(-28px)',
  'translate(-14px,-2px)',
  'none',
].map((transform) => ({ transform }))
const USING: Record<Use, string[]> = {
  swing: ['none', 'rotate(24deg)', 'rotate(-62deg)', 'none'],
  shoot: ['none', 'translateX(7px)', 'none', 'translateX(4px)', 'none'],
  lift: ['none', 'translateY(-14px)', 'translateY(-14px)', 'none'],
}
type LiveProps = { live: boolean; className?: string }

/** He wears what the page has picked, and uses what he holds when he is hit. */
function useWorn(live: boolean, own: boolean) {
  const picked = useOutfit()
  const clicks = useNotice((s) => s.clicks)
  const wear = own ? other(clicks) : picked
  const now = JSON.stringify(wear)
  const hat = useRef<HTMLSpanElement>(null)
  const held = useRef<HTMLSpanElement>(null)
  const before = useRef('')
  useEffect(() => {
    if (live && before.current && before.current !== now) {
      const on = (from: string) => [{ opacity: 0, transform: from }, { opacity: 1 }]
      hat.current?.animate?.(on('translateY(-20px)'), { duration: 600, easing: 'ease-out' })
      held.current?.animate?.(on('translateX(-16px)'), { duration: 700, easing: 'ease-out' })
    }
    before.current = now
  }, [now, live])
  const hit = () => {
    const { use } = thing(wear.thing)
    held.current?.animate?.(
      USING[use].map((transform) => ({ transform })),
      { duration: 700, easing: 'ease-in-out' },
    )
    const at = held.current?.getBoundingClientRect()
    if (at) toss(at.left, at.top + 6, 8, use === 'shoot' ? -260 : -40)
  }
  return { wear, hat, held, hit }
}

/** Where the pointer is, seen from the figure. */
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

type SnowmanProps = LiveProps & {
  /** in a look of his own, whatever is picked */
  own?: boolean
}

/** He looks at the pointer, dresses for what is picked, and uses what he holds when he is clicked or hit. */
export function Snowman({ live, own = false, className }: SnowmanProps) {
  const { hit, ...worn } = useWorn(live, own)
  const { box, look } = useLook(live)
  return (
    <div ref={box} className={className}>
      <Figure greets tip={worn.wear.tip} onHit={hit} live={live} jump={HOP} bits={10}>
        <Dressed look={look} {...worn} />
      </Figure>
    </div>
  )
}

const cloth = (a: string): Fills => ({ a, l: light(a, 32), e: shade(a) })
const BIRDS: Record<string, { rows: string[]; fills: Fills }> = {
  detective: { rows: PENGUIN, fills: {} },
  rain: {
    rows: RAIN_PENGUIN,
    fills: { y: '#c9f8ff', u: '#5ad6e8cc', x: '#3a86c8', n: 'var(--snow-navy)' },
  },
  cool: { rows: COOL_PENGUIN, fills: { b: '#ffe14d' } },
}

type PenguinProps = LiveProps & { as?: 'detective' | 'rain' | 'cool' }

const CLOTHS = ['#b98a58', '#4a4480', '#1f9d94', '#c2557f', '#d08a2e', '#4a78c8']
const TURN = { detective: 0, cool: 1, rain: 2 }

/** The detective has a scarf of the snowman's colour. It turns to the pointer, takes another coat with every click on the page, and slides on its belly when it is hit. */
export function Penguin({ as = 'detective', live, className }: PenguinProps) {
  const { scarf } = useOutfit()
  const { rows, fills } = BIRDS[as]
  const { box, look } = useLook(live)
  const turn = useNotice((s) => s.clicks) + TURN[as]
  const coat = cloth(CLOTHS[turn % CLOTHS.length])
  return (
    <div ref={box} className={className}>
      <Figure greets live={live} jump={SLIDE} bits={7}>
        <Sprite
          className={cn('edged', look === 'right' && '-scale-x-100')}
          rows={rows}
          fills={{ b: scarf, y: light(scarf), ...coat, ...fills }}
        />
      </Figure>
    </div>
  )
}

type PineProps = LiveProps & {
  young?: boolean
  /** stands under the snow of the sidebar */
  boxed?: boolean
}

/** Its snow falls off when it is touched. The flakes that land on it cover it again, from the top down. */
export function Pine({ young, live, boxed = false, className }: PineProps) {
  const rows = young ? YOUNG_PINE : PINE
  const [white, setWhite] = useState(rows.length) // rows from the top that have their snow
  const el = useRef<HTMLDivElement>(null)
  const full = white >= rows.length
  useEffect(() => {
    if (full || !live) return
    const box = () => el.current?.getBoundingClientRect()
    return addLedge({
      boxed,
      box,
      depth: () => white * FINE,
      land: () => setWhite((w) => w + FLAKE),
      missing: () => (rows.length - white) * 3,
      gap: () => (0.3 + Math.random() * 0.4) * (box()?.width ?? 0),
    })
  }, [full, live, boxed, white, rows])
  const shake = () => setWhite(0)
  const enter = () => {
    const at = el.current?.getBoundingClientRect()
    if (!full || !at) return
    toss(at.left + at.width / 2, at.top + at.height / 2, young ? 5 : 9)
    shake()
  }
  return (
    <div ref={el} className={className}>
      <Figure live={live} onHit={shake} onEnter={enter} jump={SWAY} bits={young ? 5 : 9}>
        <Sprite
          className="edged"
          rows={full ? rows : [...rows.slice(0, white), ...bare(rows.slice(white))]}
        />
      </Figure>
    </div>
  )
}
