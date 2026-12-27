import { type PointerEvent, useEffect, useRef } from 'react'
import { useTheme } from '@/lib/app/theme'
import { carry, fall, hold, release, toss } from '@/lib/app/snow-bits'
import { brush, type Column, drift, gaps, ground, left, type Shape } from '@/lib/app/snow-pile'
import { CELL } from '@/lib/app/winter-art'
import { cn } from '@/lib/utils'

const RESTS = 1000 // ms without a touch before new snow falls
const STEP = 90
const HIGH = 260 // px over the drift where a new flake starts
const BAND = 7 // rows that can be touched, so the card under the drift stays free

type PileProps = {
  /** a drift on a corner, or `ground` from side to side */
  shape: Shape | 'ground'
  corner?: 'left' | 'right'
  /** rows of the drawing, and the row of the edge the snow lies on */
  rows: number
  edge: number
  live: boolean
  className?: string
}

/** What is drawn in a cell: snow, its shaded foot, the line around it in the light theme, or nothing. */
function inkOf(pile: Column[], edge: number, x: number, y: number) {
  const inside = (cx: number, cy: number) => {
    const c = pile[cx]
    return !!c && left(c) > 0 && cy >= edge - c.up + c.gone && cy <= edge + c.down
  }
  if (inside(x, y)) return pile[x].down > 0 && y === edge + pile[x].down ? 'shade' : 'cap'
  const beside = inside(x - 1, y) || inside(x + 1, y) || inside(x, y + 1)
  return beside ? 'line' : undefined
}

export function Pile({ shape, corner = 'left', rows, edge, live, className }: PileProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const pile = useRef<Column[]>([])
  const coming = useRef<number[]>([])
  const paint = useRef(() => {})
  const snowing = useRef(0)
  const touched = useRef(0)
  const moved = useRef(0)
  const theme = useTheme((s) => s.theme)

  useEffect(() => {
    const cv = canvas.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    paint.current = () => {
      const css = getComputedStyle(cv)
      ctx.clearRect(0, 0, cv.width, cv.height)
      for (let x = 0; x < pile.current.length; x++)
        for (let y = 0; y < rows; y++) {
          const ink = inkOf(pile.current, edge, x, y)
          if (!ink) continue
          ctx.fillStyle = css.getPropertyValue(`--snow-${ink}`).trim()
          ctx.fillRect(x * CELL, y * CELL, CELL, CELL)
        }
    }
    const layout = () => {
      const cols = Math.ceil(cv.clientWidth / CELL)
      if (cols === pile.current.length) return
      const made = shape === 'ground' ? ground(cols, 2) : drift(cols, shape)
      pile.current = corner === 'right' ? made.reverse() : made
      coming.current = made.map(() => 0)
      cv.width = cols * CELL
      cv.height = rows * CELL
      paint.current()
    }
    const size = new ResizeObserver(layout)
    size.observe(cv)
    layout()
    return () => {
      size.disconnect()
      clearInterval(snowing.current)
      snowing.current = 0
      release()
    }
  }, [shape, corner, rows, edge])

  useEffect(() => paint.current(), [theme])

  const colOf = (e: PointerEvent) =>
    Math.floor((e.clientX - (canvas.current?.getBoundingClientRect().left ?? 0)) / CELL)

  // New snow comes from the sky: a flake for each missing layer, and the layer is back when it lands.
  const snowOn = () => {
    const [columns, due] = [pile.current, coming.current]
    if (performance.now() - touched.current < RESTS) return
    if (columns.every((c) => !c.gone)) {
      clearInterval(snowing.current)
      snowing.current = 0
      return
    }
    const open = gaps(columns, due)
    for (let i = 0; i < Math.ceil(open.length / 60); i++) {
      const x = open[Math.floor(Math.random() * open.length)]
      if (due[x] >= columns[x].gone) continue
      due[x]++
      const at = () => {
        const box = canvas.current?.getBoundingClientRect()
        const c = columns[x]
        return box && { x: box.left + x * CELL, y: box.top + (edge - c.up + c.gone - 1) * CELL }
      }
      fall(at, HIGH, () => {
        due[x]--
        columns[x].gone = Math.max(0, columns[x].gone - 1)
        paint.current()
      })
    }
  }

  const take = (e: PointerEvent, radius: number, layers: number) => {
    const push = Math.max(-260, Math.min(260, e.movementX * 25))
    const box = canvas.current?.getBoundingClientRect()
    const hit = brush(pile.current, colOf(e), radius, layers)
    if (!box || !hit.length) return false
    for (const x of hit)
      if (Math.random() < 0.5) toss(box.left + x * CELL, box.top + (edge - 1) * CELL, 1, push)
    touched.current = performance.now()
    paint.current()
    snowing.current ||= window.setInterval(snowOn, STEP)
    return true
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
