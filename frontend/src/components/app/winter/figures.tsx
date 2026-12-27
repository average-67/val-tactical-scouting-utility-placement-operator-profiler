import { type ReactNode, useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { addTarget, toss } from '@/lib/app/snow-bits'
import { addLedge } from '@/lib/app/snow-land'
import { drawn, type Outfit, spare } from '@/lib/app/hats'
import { thing, type Use } from '@/lib/app/things'
import {
  bare,
  CELL,
  LINE,
  type Look,
  MAN_CELL,
  parts,
  PINE,
  SNOW,
  snowman,
  YOUNG_PINE,
} from '@/lib/app/winter-art'
import type { Fills } from '@/lib/app/winter-art'
import { useOutfit } from '@/hooks/use-outfit'
import { cn } from '@/lib/utils'

const AHEAD = 60 // px beside the snowman that he looks straight at
const FLAKE = 2 // rows of a tree that one flake covers

type SpriteProps = { rows: readonly string[]; fills?: Fills; cell?: number; className?: string }

const Sprite = ({ rows, fills, cell = CELL, className }: SpriteProps) => (
  <svg
    width={(rows[0].length + 2) * cell}
    height={(rows.length + 2) * cell}
    viewBox={`-1 -1 ${rows[0].length + 2} ${rows.length + 2}`}
    shapeRendering="crispEdges"
    className={className}
  >
    {parts(rows).map(({ ink, d }) => (
      <path
        key={ink}
        d={d}
        fill={{ ...SNOW, ...fills }[ink]}
        className="motion-safe:transition-[fill] motion-safe:duration-500"
      />
    ))}
  </svg>
)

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
const USING: Record<Use, string[]> = {
  swing: ['none', 'rotate(24deg)', 'rotate(-62deg)', 'none'],
  shoot: ['none', 'translateX(7px)', 'none', 'translateX(4px)', 'none'],
  lift: ['none', 'translateY(-14px)', 'translateY(-14px)', 'none'],
}
const NO_LINE = { [LINE]: 'none' } // the hat lies between his outline and him
const HAND = { x: -1, y: 5 }
const LIFTS =
  'motion-safe:transition-[translate] motion-safe:duration-500 motion-safe:ease-out group-hover:-translate-y-1'

type LiveProps = { live: boolean; className?: string }

let lastWorn = ''
const useHits = create(() => ({ id: '', count: 0 })) // one for every snowman on the page

/** What is picked on the page dresses him; with nothing picked, a click gives him the next outfit. */
function useWorn(live: boolean) {
  const own = useOutfit()
  const id = JSON.stringify(own)
  const hits = useHits()
  const count = hits.id === id && !own.tip ? hits.count : 0
  const wear = count ? spare(count) : own
  const now = `${id}${count}`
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
    if (!own.tip) return useHits.setState({ id, count: count + 1 })
    const { use } = thing(own.thing)
    held.current?.animate?.(
      USING[use].map((transform) => ({ transform })),
      { duration: 700, easing: 'ease-in-out' },
    )
    const at = held.current?.getBoundingClientRect()
    if (at) toss(at.left, at.top + 6, 8, use === 'shoot' ? -260 : -40)
  }
  return { wear, hat, held, hit }
}

type DressedProps = Pick<ReturnType<typeof useWorn>, 'hat' | 'held'> & { wear: Outfit; look: Look }

function Dressed({ wear, look, hat, held }: DressedProps) {
  const top = drawn(wear.hat)
  const { rows, at, fills } = thing(wear.thing)
  const body = {
    a: wear.coat,
    e: `color-mix(in oklab, ${wear.coat} 68%, black)`,
    b: wear.scarf,
  }
  const man = snowman(look)
  const [x, y] = [at[0] + 1.5, at[1] + 1.5].map((cells) => cells * MAN_CELL)
  return (
    <>
      <Sprite rows={man} fills={body} cell={MAN_CELL} className="absolute inset-0" />
      <span ref={hat} className="absolute left-0" style={{ top: -top.rise * MAN_CELL }}>
        <Sprite rows={top.rows} fills={top.fills} cell={MAN_CELL} className={LIFTS} />
      </span>
      <Sprite rows={man} fills={{ ...body, ...NO_LINE }} cell={MAN_CELL} className="relative" />
      <span
        ref={held}
        className="absolute"
        style={{
          left: (HAND.x - at[0]) * MAN_CELL,
          top: (HAND.y - at[1]) * MAN_CELL,
          transformOrigin: `${x}px ${y}px`,
        }}
      >
        <Sprite rows={rows} fills={fills} cell={MAN_CELL} className={LIFTS} />
      </span>
    </>
  )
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
      depth: () => white * CELL,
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
        <Sprite rows={full ? rows : [...rows.slice(0, white), ...bare(rows.slice(white))]} />
      </Figure>
    </div>
  )
}
