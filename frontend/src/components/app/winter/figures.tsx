import { useEffect, useRef, useState } from 'react'
import { addTarget, toss } from '@/lib/app/snow-bits'
import { addLedge } from '@/lib/app/snow-land'
import { bare, CELL, type Look, parts, PINE, snowman, YOUNG_PINE } from '@/lib/app/winter-art'
import { cn } from '@/lib/utils'

const AHEAD = 60 // px beside the snowman that he looks straight at
const FLAKE = 2 // rows of a tree that one flake covers

type SpriteProps = { rows: string[]; className?: string }

const Sprite = ({ rows, className }: SpriteProps) => (
  <svg
    width={(rows[0].length + 2) * CELL}
    height={(rows.length + 2) * CELL}
    viewBox={`-1 -1 ${rows[0].length + 2} ${rows.length + 2}`}
    shapeRendering="crispEdges"
    className={className}
  >
    {parts(rows).map(({ ink, d }) => (
      <path key={ink} d={d} fill={`var(--snow-${ink})`} />
    ))}
  </svg>
)

type FigureProps = {
  rows: string[]
  live: boolean
  /** clicked, or hit by a snowball */
  onHit?: () => void
  onEnter?: () => void
  jump: Keyframe[]
  bits: number
  className?: string
}

function Figure({ rows, live, onHit, onEnter, jump, bits, className }: FigureProps) {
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
      onClick={live ? hit : undefined}
      onPointerEnter={live ? onEnter : undefined}
      className={cn('block', live ? 'pointer-events-auto' : 'pointer-events-none', className)}
    >
      <Sprite rows={rows} />
    </button>
  )
}

const HOP = [0, -7, -9, -7, 0, -2, 0].map((y) => ({ transform: `translateY(${y}px)` }))
const SWAY = [0, -2, 2, -1, 1, 0].map((x) => ({ transform: `translateX(${x}px)` }))

type LiveProps = { live: boolean; className?: string }

/** He looks at the pointer, and hops when he is clicked or hit. */
export function Snowman({ live, className }: LiveProps) {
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
  return (
    <div ref={box} className={className}>
      <Figure rows={snowman(look)} live={live} jump={HOP} bits={14} />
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
      <Figure
        rows={full ? rows : [...rows.slice(0, white), ...bare(rows.slice(white))]}
        live={live}
        onHit={shake}
        onEnter={enter}
        jump={SWAY}
        bits={young ? 5 : 9}
      />
    </div>
  )
}
