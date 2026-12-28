import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { addTarget, toss } from '@/lib/app/snow-bits'
import { addLedge } from '@/lib/app/snow-land'
import { thing, type Use } from '@/lib/app/things'
import {
  bare,
  BOOMBOX,
  CHICK,
  CITY,
  COOL_PENGUIN,
  type Fills,
  FINE,
  light,
  type Look,
  parts,
  PENGUIN,
  PINE,
  RAIN_PENGUIN,
  shade,
  SIGN,
  SNOW,
  YOUNG_PINE,
} from '@/lib/app/winter-art'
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
}

function Figure({ children, live, tip, onHit, onEnter, jump, bits }: FigureProps) {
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

let lastWorn = ''

/** He wears what the page has picked, and uses what he holds when he is hit. */
function useWorn(live: boolean) {
  const wear = useOutfit()
  const now = JSON.stringify(wear)
  const hat = useRef<HTMLSpanElement>(null)
  const held = useRef<HTMLSpanElement>(null)
  const before = useRef(lastWorn)
  useEffect(() => {
    if (live && before.current && before.current !== now) {
      const on = (from: string) => [{ opacity: 0, transform: from }, { opacity: 1 }]
      hat.current?.animate?.(on('translateY(-20px)'), { duration: 600, easing: 'ease-out' })
      held.current?.animate?.(on('translateX(-16px)'), { duration: 700, easing: 'ease-out' })
    }
    before.current = lastWorn = now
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

/** He looks at the pointer, dresses for what is picked, and uses what he holds when he is clicked or hit. */
export function Snowman({ live, className }: LiveProps) {
  const box = useRef<HTMLDivElement>(null)
  const { hit, ...worn } = useWorn(live)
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
  return (
    <div ref={box} className={className}>
      <Figure tip={worn.wear.tip} onHit={hit} live={live} jump={HOP} bits={10}>
        <Dressed look={look} {...worn} />
      </Figure>
    </div>
  )
}

const cloth = (a: string): Fills => ({ a, l: light(a, 32), e: shade(a) })
const PINK = '#ff5fa2'
const BIRDS: Record<string, { rows: string[]; fills: Fills }> = {
  detective: { rows: PENGUIN, fills: cloth('#b98a58') },
  rain: {
    rows: RAIN_PENGUIN,
    fills: { y: '#c9f8ff', u: '#5ad6e8cc', x: '#3a86c8', n: 'var(--snow-navy)' },
  },
  cool: { rows: COOL_PENGUIN, fills: { ...cloth('#4a4480'), b: '#ffe14d' } },
  chick: { rows: CHICK, fills: { y: '#ffd84a', x: '#e08a3a' } },
}
const TAPE: Fills = { ...cloth(PINK), b: '#ffd84a' }

type PenguinProps = LiveProps & { as?: 'detective' | 'rain' | 'cool' | 'chick' }

/** The detective has a scarf of the snowman's colour. It slides on its belly when it is clicked or hit; a chick only hops. */
export function Penguin({ as = 'detective', live, className }: PenguinProps) {
  const { scarf } = useOutfit()
  const chick = as === 'chick'
  const { rows, fills } = BIRDS[as]
  return (
    <div className={className}>
      <Figure live={live} jump={chick ? HOP : SLIDE} bits={chick ? 3 : 7}>
        <Sprite className="rim" rows={rows} fills={{ b: scarf, y: light(scarf), ...fills }} />
      </Figure>
    </div>
  )
}

/** It jumps to its own beat. */
export const Boombox = ({ live, className }: LiveProps) => (
  <div className={className}>
    <Figure live={live} jump={[...HOP, ...HOP]} bits={0}>
      <Sprite className="rim" rows={BOOMBOX} fills={TAPE} />
    </Figure>
  </div>
)

/** Knocked, it shakes. */
export const Sign = ({ live, className }: LiveProps) => (
  <div className={className}>
    <Figure live={live} jump={SWAY} bits={3}>
      <Sprite className="rim" rows={SIGN} />
    </Figure>
  </div>
)

/** The city behind the snow, the same street over and over. */
export function City({ className }: { className?: string }) {
  const id = useId()
  const width = CITY[0].length
  return (
    <svg
      aria-hidden
      width="100%"
      height={CITY.length * FINE}
      shapeRendering="crispEdges"
      className={className}
    >
      <pattern
        id={id}
        width={width}
        height={CITY.length}
        patternUnits="userSpaceOnUse"
        patternTransform={`scale(${FINE})`}
      >
        {parts(CITY).map(({ ink, d }) => (
          <path key={ink} d={d} fill={SNOW[ink]} />
        ))}
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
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
          className="rim"
          rows={full ? rows : [...rows.slice(0, white), ...bare(rows.slice(white))]}
        />
      </Figure>
    </div>
  )
}
