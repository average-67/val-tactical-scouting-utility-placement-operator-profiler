import { type PointerEvent, useEffect, useRef } from 'react'
import { useTheme } from '@/lib/app/theme'
import { sinceFrame } from '@/lib/app/motion'
import { carry, hold, release, toss } from '@/lib/app/snow-bits'
import { addLedge } from '@/lib/app/snow-land'
import {
  brush,
  type Column,
  drift,
  ground,
  left,
  missing,
  reach,
  room,
  settle,
  type Shape,
  thin,
} from '@/lib/app/snow-pile'
import { CELL } from '@/lib/app/winter-art'
import { cn } from '@/lib/utils'

// part of the snow that still has to fall when the app opens; the ground carries trees
const FIRST = { drift: 0.85, ground: 0.3 }
const SOFT = 4 // cells per second that fade in after a flake landed
const SLIDE = 5 // columns the snow of one flake can slide to a side
const BAND = 7 // rows that can be touched, so the card under the drift stays free

/** The snow lies on while the coach goes from page to page. */
const kept = new Map<string, Column[]>()

type PileProps = {
  /** its name in `kept` */
  place: string
  /** a drift on a corner, or `ground` from side to side */
  shape: Shape | 'ground'
  corner?: 'left' | 'right'
  /** rows of the drawing, and the row of the edge the snow lies on */
  rows: number
  edge: number
  live: boolean
  /** filled by the snow of the sidebar */
  boxed?: boolean
  className?: string
}

/** How much of a cell is snow, 0 to 1, when its column shows `shown` cells of it. */
function cover(c: Column | undefined, shown: number, row: number) {
  if (!c || !shown) return 0
  const inside = (have: number) => {
    const { over, under } = reach(c, have)
    return have > 0 && row >= -over && row <= under
  }
  if (inside(Math.floor(shown))) return 1
  return inside(Math.ceil(shown)) ? shown % 1 : 0
}

function draw(
  ctx: CanvasRenderingContext2D,
  pile: Column[],
  shown: number[],
  { rows, edge }: { rows: number; edge: number },
) {
  const css = getComputedStyle(ctx.canvas)
  const [cap, shade, line] = ['cap', 'shade', 'line'].map((ink) =>
    css.getPropertyValue(`--snow-${ink}`).trim(),
  )
  const at = (x: number, y: number) => cover(pile[x], shown[x], y - edge)
  const cell = (x: number, y: number, a: number, fill: string) => {
    if (a <= 0) return
    ctx.globalAlpha = a
    ctx.fillStyle = fill
    ctx.fillRect(x * CELL, y * CELL, CELL, CELL)
  }
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  pile.forEach((c, x) => {
    for (let y = 0; y < rows; y++) {
      const here = at(x, y)
      if (here < 1) cell(x, y, Math.max(at(x - 1, y), at(x + 1, y), at(x, y + 1)), line)
      cell(x, y, here, c.down > 0 && y === edge + c.down ? shade : cap)
    }
  })
}

/** Puts whoever stands beside the pile on top of the snow under its feet. */
function stand(canvas: HTMLCanvasElement, pile: Column[]) {
  const box = canvas.parentElement
  for (const el of box?.parentElement?.querySelectorAll<HTMLElement>('[data-stands]') ?? []) {
    const from = el.offsetLeft - box!.offsetLeft
    const feet = pile.slice(
      Math.max(0, Math.round((from + el.offsetWidth / 4) / CELL)),
      Math.max(0, Math.round((from + (3 * el.offsetWidth) / 4) / CELL)),
    )
    if (!feet.length) continue
    const high = Math.min(...feet.map((c) => (left(c) > 0 ? reach(c, left(c)).over + 1 : 0)))
    el.style.translate = `0 ${-high * CELL}px`
  }
}

export function Pile({
  place,
  shape,
  corner = 'left',
  rows,
  edge,
  live,
  boxed = false,
  className,
}: PileProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const pile = useRef<Column[]>([])
  const shown = useRef<number[]>([])
  const fade = useRef(() => {})
  const moved = useRef(0)
  const theme = useTheme((s) => s.theme)

  useEffect(() => {
    const cv = canvas.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    let frame = 0
    let last = 0
    const paint = () => draw(ctx, pile.current, shown.current, { rows, edge })
    // new snow fades in; what was brushed off is gone at once
    const tick = (t: number) => {
      const by = sinceFrame(t, last) * SOFT
      last = t
      let more = false
      shown.current = pile.current.map((c, x) => {
        const now = Math.min(left(c), shown.current[x] + by)
        more ||= now < left(c)
        return now
      })
      paint()
      frame = more ? requestAnimationFrame(tick) : 0
    }
    fade.current = () => {
      stand(cv, pile.current)
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
    const layout = () => {
      const cols = Math.ceil(cv.clientWidth / CELL)
      if (!cols || cols === pile.current.length) return
      const before = kept.get(place)
      let made = before
      if (made?.length !== cols) {
        made = shape === 'ground' ? ground(cols, 2) : drift(cols, shape)
        if (corner === 'right') made.reverse()
        thin(made, before ? missing(before) : FIRST[shape === 'ground' ? shape : 'drift'])
      }
      if (live) kept.set(place, made)
      else made.forEach((c) => (c.gone = 0))
      pile.current = made
      shown.current = made.map(left)
      cv.width = cols * CELL
      cv.height = rows * CELL
      paint()
      stand(cv, made)
    }
    const size = new ResizeObserver(layout)
    size.observe(cv)
    layout()
    return () => {
      size.disconnect()
      cancelAnimationFrame(frame)
      release()
    }
  }, [place, shape, corner, rows, edge, live])

  useEffect(() => fade.current(), [theme])

  useEffect(() => {
    if (!live) return
    return addLedge({
      boxed,
      box: () => canvas.current?.getBoundingClientRect(),
      depth: (x) => {
        const c = pile.current[Math.floor(x / CELL)]
        return c && room(c) > 0 ? (edge - Math.max(0, reach(c, left(c)).over)) * CELL : undefined
      },
      land: (x, size) => {
        settle(pile.current, Math.floor(x / CELL), size * 2, SLIDE)
        fade.current()
      },
      missing: () => pile.current.reduce((n, c) => n + c.gone, 0),
      gap: () => {
        const open = pile.current.flatMap((c, x) => (c.gone > 0 ? [x] : []))
        return open.length ? open[Math.floor(Math.random() * open.length)] * CELL : undefined
      },
    })
  }, [live, boxed, edge])

  const take = (e: PointerEvent, radius: number, layers: number) => {
    const box = canvas.current?.getBoundingClientRect()
    if (!box) return false
    const push = Math.max(-120, Math.min(120, e.movementX * 12))
    const hit = brush(pile.current, Math.floor((e.clientX - box.left) / CELL), radius, layers)
    for (const x of hit)
      if (Math.random() < 0.5) toss(box.left + x * CELL, box.top + (edge - 1) * CELL, 1, push)
    if (hit.length) fade.current()
    return hit.length > 0
  }

  const grab = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !take(e, 5, 4) || e.pointerType === 'touch') return
    e.currentTarget.setPointerCapture(e.pointerId)
    moved.current = e.timeStamp
    hold(e.clientX, e.clientY)
  }

  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      carry(e.clientX, e.clientY, (e.timeStamp - moved.current) / 1000)
      moved.current = e.timeStamp
    } else if (e.pointerType !== 'touch') take(e, 2, 1)
  }

  return (
    <div
      aria-hidden
      className={cn('pointer-events-none', className)}
      style={{ height: rows * CELL }}
    >
      <canvas ref={canvas} className="size-full" />
      {live && (
        <div
          className="pointer-events-auto absolute inset-x-0 cursor-grab select-none active:cursor-grabbing"
          style={{ top: (edge - BAND + 2) * CELL, height: BAND * CELL }}
          onPointerDown={grab}
          onPointerMove={move}
          onPointerUp={release}
          onPointerCancel={release}
        />
      )}
    </div>
  )
}
