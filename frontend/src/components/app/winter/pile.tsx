import { type PointerEvent, useEffect, useRef } from 'react'
import { grown, rem, ungrown } from '@/lib/app/grow'
import { useTheme } from '@/lib/app/theme'
import { sinceFrame } from '@/lib/app/motion/motion'
import { carry, hold, release, toss } from '@/lib/app/winter/snow-bits'
import { addLedge } from '@/lib/app/winter/snow-land'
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
} from '@/lib/app/winter/snow-pile'
import { CELL } from '@/lib/app/winter/winter-art'
import { cn } from '@/lib/utils'

const FIRST = { drift: 0.4, ground: 0.2 }
const SOFT = 4
const SLIDE = 5
const BAND = 7

const kept = new Map<string, Column[]>()

type PileProps = {
  place: string
  shape: Shape | 'ground'
  corner?: 'left' | 'right'
  rows: number
  edge: number
  live: boolean
  boxed?: boolean
  className?: string
}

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

function stand(canvas: HTMLCanvasElement, pile: Column[], shape: Shape | 'ground') {
  if (shape !== 'ground') return
  const box = canvas.parentElement!
  const figures = [...(box.parentElement?.querySelectorAll<HTMLElement>('[data-stands]') ?? [])]
  if (!figures.length) return
  const cell = CELL * grown()
  const start = box.getBoundingClientRect().left
  const places = figures.map((el) => el.getBoundingClientRect())
  figures.forEach((el, i) => {
    const from = places[i].left - start
    const { width } = places[i]
    const feet = pile.slice(
      Math.max(0, Math.round((from + width / 4) / cell)),
      Math.max(0, Math.round((from + (3 * width) / 4) / cell)),
    )
    if (!feet.length) return
    const high = Math.min(...feet.map((c) => (left(c) > 0 ? reach(c, left(c)).over + 1 : 0)))
    const up = high ? `0px ${rem(-high * CELL)}` : '0px'
    if (el.style.translate !== up) el.style.translate = up
  })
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
      stand(cv, pile.current, shape)
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
    const layout = () => {
      const by = grown()
      cv.classList.toggle('pixels', by > 1)
      const cols = Math.ceil(cv.clientWidth / (CELL * by))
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
      stand(cv, made, shape)
    }
    const scene = shape === 'ground' ? cv.parentElement?.parentElement : undefined
    let walk = 0
    const follow = () => {
      stand(cv, pile.current, shape)
      walk = scene?.querySelector('[data-walks]') ? requestAnimationFrame(follow) : 0
    }
    const start = () => {
      if (!walk) follow()
    }
    scene?.addEventListener('transitionrun', start)
    const size = new ResizeObserver(layout)
    size.observe(cv)
    layout()
    return () => {
      size.disconnect()
      scene?.removeEventListener('transitionrun', start)
      cancelAnimationFrame(walk)
      cancelAnimationFrame(frame)
      release()
    }
  }, [place, shape, corner, rows, edge, live])

  useEffect(() => fade.current(), [theme])

  useEffect(() => {
    if (!live) return
    return addLedge({
      boxed,
      box: () => {
        const cv = canvas.current
        if (cv && getComputedStyle(cv).visibility === 'visible')
          return ungrown(cv.getBoundingClientRect())
      },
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
    const cell = CELL * grown()
    const push = Math.max(-120, Math.min(120, e.movementX * 12))
    const hit = brush(pile.current, Math.floor((e.clientX - box.left) / cell), radius, layers)
    for (const x of hit)
      if (Math.random() < 0.5) toss(box.left + x * cell, box.top + (edge - 1) * cell, 1, push)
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
      data-snow
      className={cn('pointer-events-none', className)}
      style={{ height: rem(rows * CELL) }}
    >
      <canvas ref={canvas} className="size-full" />
      {live && (
        <div
          className="pointer-events-auto absolute inset-x-0 cursor-grab select-none active:cursor-grabbing"
          style={{ top: rem((edge - BAND + 2) * CELL), height: rem(BAND * CELL) }}
          onPointerDown={grab}
          onPointerMove={move}
          onPointerUp={release}
          onPointerCancel={release}
        />
      )}
    </div>
  )
}
