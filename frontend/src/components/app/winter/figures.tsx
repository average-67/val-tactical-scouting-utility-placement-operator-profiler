import { type ReactNode, useEffect, useRef, useState } from 'react'
import { type Hat, OTHER } from '@/lib/app/hats'
import { anyOf, type Move, SMALL, TRICKS } from '@/lib/app/moves'
import { addTarget, toss } from '@/lib/app/snow-bits'
import { tipOn } from '@/lib/app/tips'
import { addLedge } from '@/lib/app/snow-land'
import { thing, type Use } from '@/lib/app/things'
import {
  bare,
  COOL_PENGUIN,
  FINE,
  GIFTS,
  type Look,
  PENGUIN,
  PINE,
  YOUNG_PINE,
} from '@/lib/app/winter-art'
import { useNotice } from '@/hooks/use-notice'
import { useOutfit } from '@/hooks/use-outfit'
import { cn } from '@/lib/utils'
import { Dressed, Worn } from './dressed'
import { type Bulb, Lights, TreeStar } from './lights'
import { Sprite } from './sprite'

const AHEAD = 60 // px beside a figure that it looks straight at
const FLAKE = 2 // rows of a tree that one flake covers
const OFTEN = 0.35 // of the clicks on the page that a figure answers

type FigureProps = {
  children: ReactNode
  live: boolean
  tip?: string
  /** clicked, or hit by a snowball */
  onHit?: () => void
  onEnter?: () => void
  /** what it does when it is hit; without this, any trick */
  jump?: Move
  bits: number
  /** answers some clicks on the page with a small move */
  lively?: boolean
}

function Figure({ children, live, tip, onHit, onEnter, jump, bits, lively }: FigureProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const play = ({ frames, ms }: Move) =>
    ref.current?.animate?.(frames, { duration: ms, easing: 'ease-in-out' })
  const box = () => ref.current?.getBoundingClientRect()
  const hit = () => {
    const at = box()
    if (!at) return
    toss(at.left + at.width / 2, at.top + at.height / 3, bits)
    play(jump ?? anyOf(TRICKS))
    onHit?.()
  }
  useEffect(() => (live ? addTarget({ box, hit }) : undefined))
  const clicks = useNotice((s) => s.clicks)
  const seen = useRef(clicks)
  useEffect(() => {
    if (seen.current === clicks) return
    seen.current = clicks
    // a trick goes on to its end
    if (live && lively && Math.random() < OFTEN && !ref.current?.getAnimations?.().length)
      play(anyOf(SMALL))
  }, [clicks, live, lively])
  return (
    <button
      ref={ref}
      type="button"
      aria-hidden
      tabIndex={-1}
      {...tipOn(tip)}
      onClick={live ? hit : undefined}
      onPointerEnter={live ? onEnter : undefined}
      className={cn('group relative block', live ? 'pointer-events-auto' : 'pointer-events-none')}
    >
      {children}
    </button>
  )
}

const frames = (transforms: string[]) => transforms.map((transform) => ({ transform }))
const SWAY: Move = {
  ms: 900,
  frames: frames([0, -2, 2, -1, 1, 0].map((x) => `translateX(${x}px)`)),
}
const BOUNCE: Move = {
  ms: 600,
  frames: frames([0, -6, 0, -2, 0].map((y) => `translateY(${y}px)`)),
}
const USING: Record<Use, Keyframe[]> = {
  swing: frames(['none', 'rotate(24deg)', 'rotate(-62deg)', 'none']),
  shoot: frames(['none', 'translateX(7px)', 'none', 'translateX(4px)', 'none']),
  lift: frames(['none', 'translateY(-14px)', 'translateY(-14px)', 'none']),
}
/** The pile beside it lifts it onto the snow. */
const STANDS = 'motion-safe:transition-[translate] motion-safe:duration-500'
type LiveProps = { live: boolean; className?: string }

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

/** He looks at the pointer, holds what is picked on the page, and uses it when he is clicked; with free hands he does a trick. */
export function Snowman({ live, own = false, className }: SnowmanProps) {
  const picked = useOutfit()
  const wear = own ? OTHER : picked
  const { box, look } = useLook(live)
  const held = useRef<HTMLSpanElement>(null)
  const use = wear.thing && thing(wear.thing).use
  const hit = () => {
    if (!use) return
    held.current?.animate?.(USING[use], { duration: 700, easing: 'ease-in-out' })
    const at = held.current?.getBoundingClientRect()
    if (at) toss(at.left, at.top + 6, 8, use === 'shoot' ? -260 : -40)
  }
  return (
    <div ref={box} data-stands className={cn(STANDS, className)}>
      <Figure lively tip={wear.tip} onHit={hit} live={live} jump={use && BOUNCE} bits={10}>
        <Dressed look={look} wear={wear} held={held} />
      </Figure>
    </div>
  )
}

const HATS: Record<string, Hat | undefined> = {
  santa: ['santa', '#e0384f', '#ffffff'],
  muffs: ['muffs', '#2f9d94', '#ffc23e'],
}

type PenguinProps = LiveProps & { as?: 'santa' | 'muffs' | 'cool'; scarf?: string }

/** It turns to the pointer, and does any trick when it is hit. */
export function Penguin({ as = 'muffs', scarf = '#e0384f', live, className }: PenguinProps) {
  const { box, look } = useLook(live)
  return (
    <div ref={box} data-stands className={cn(STANDS, className)}>
      <Figure lively live={live} bits={7}>
        <span className={cn('block', look === 'right' && '-scale-x-100')}>
          <Worn
            rows={as === 'cool' ? COOL_PENGUIN : PENGUIN}
            hat={HATS[as]}
            scarf={scarf}
            low={1}
          />
        </span>
      </Figure>
    </div>
  )
}

/** Two presents; they jump when they are touched. */
export const Gifts = ({ live, className }: LiveProps) => (
  <div data-stands className={cn(STANDS, className)}>
    <Figure live={live} jump={BOUNCE} bits={4}>
      <Sprite
        className="edged"
        rows={GIFTS}
        fills={{ a: '#e0384f', y: '#ffd24a', x: '#5a62d6', u: '#8ff0dc' }}
      />
    </Figure>
  </div>
)

const BULBS: Bulb[] = [
  [7, 5],
  [10, 6],
  [6, 9],
  [10, 10],
  [8, 12],
  [4, 13],
  [12, 13],
  [6, 16],
  [10, 17],
  [4, 19],
  [8, 19],
  [12, 20],
  [2, 21],
  [6, 21],
  [10, 21],
  [15, 21],
]
const YOUNG_BULBS: Bulb[] = [
  [5, 3],
  [4, 5],
  [6, 7],
  [3, 8],
  [7, 9],
  [5, 10],
  [2, 11],
  [8, 11],
]

type PineProps = LiveProps & {
  young?: boolean
  /** stands under the snow of the sidebar */
  boxed?: boolean
  /** which pattern its lights start with */
  turn?: number
}

/** In lights, with a star. Its snow falls off when it is touched. The flakes that land on it cover it again, from the top down. */
export function Pine({ young, live, boxed = false, turn, className }: PineProps) {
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
        <Lights
          bulbs={young ? YOUNG_BULBS : BULBS}
          size={[rows[0].length, rows.length]}
          live={live}
          turn={turn}
        />
        {!young && <TreeStar width={rows[0].length} />}
      </Figure>
    </div>
  )
}
