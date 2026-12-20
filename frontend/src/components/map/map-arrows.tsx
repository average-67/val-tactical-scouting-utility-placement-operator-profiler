import { arrowPath, shareOpacity, shareWidth, type Pt } from '@/lib/map/arrows'
import { cn } from '@/lib/utils'
import { sideColour } from './mark-logic'
import type { Side } from '@/api/generated'

export type ArrowMark = {
  id: string
  from: Pt
  to: Pt
  count: number
  total: number
  // a wall is a thick dashed line without a head: it is an estimate
  wall?: boolean
  // text drawn at the middle, e.g. "3/14 kills"
  label?: string
  title: string
  on?: boolean
  onPick?: (id: string) => void
  onHover?: (id?: string) => void
}

export type DotMark = {
  id: string
  at: Pt
  count: number
  total: number
  side?: Side
  title: string
  on?: boolean
  onPick?: (id: string) => void
  onHover?: (id?: string) => void
}

const WALL_WIDTH = 1.8

// A place the team casts from: its size follows the rounds with a cast there.
function Dot({ d }: { d: DotMark }) {
  const r = 1 + 2.5 * Math.sqrt(d.total ? d.count / d.total : 0)
  return (
    <circle
      cx={d.at.u * 100}
      cy={d.at.v * 100}
      r={d.on ? r + 0.6 : r}
      style={{ fill: sideColour(d.side), opacity: d.total < 8 ? 0.5 : 0.85 }}
      className={cn(
        'pointer-events-auto cursor-pointer stroke-background',
        d.on && 'stroke-foreground',
      )}
      strokeWidth={d.on ? 0.6 : 0.3}
      role="button"
      tabIndex={0}
      aria-pressed={d.on}
      aria-label={d.title}
      onClick={(e) => {
        e.stopPropagation()
        d.onPick?.(d.id)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          d.onPick?.(d.id)
        }
      }}
      onPointerEnter={() => d.onHover?.(d.id)}
      onPointerLeave={() => d.onHover?.(undefined)}
    >
      <title>{d.title}</title>
    </circle>
  )
}

function Mark({ a }: { a: ArrowMark }) {
  const p = arrowPath(a.from, a.to)
  if (!p) return null
  const opacity = a.wall ? 0.55 : shareOpacity(a.count, a.total)
  const width = a.wall ? WALL_WIDTH : shareWidth(a.count, a.total)
  const mid = { x: (p.line.x1 + p.line.x2) / 2, y: (p.line.y1 + p.line.y2) / 2 }
  const pick = a.onPick
  return (
    <g
      className={cn('stroke-foreground fill-none', a.on && 'stroke-primary')}
      style={{ opacity: a.on ? 1 : opacity }}
    >
      <line
        {...p.line}
        strokeWidth={a.on ? width + 0.4 : width}
        strokeDasharray={a.wall ? '2.4 1.6' : undefined}
        strokeLinecap="round"
      />
      {!a.wall && <polygon points={p.head} className="fill-current" strokeWidth={0.3} />}
      {a.label && (
        <text
          x={mid.x}
          y={mid.y - 1.2}
          textAnchor="middle"
          className="fill-foreground stroke-none text-[2.6px]"
        >
          {a.label}
        </text>
      )}
      <title>{a.title}</title>
      {(pick || a.onHover) && (
        <line
          {...p.line}
          strokeWidth={4}
          stroke="transparent"
          className="pointer-events-auto cursor-pointer"
          role={pick ? 'button' : undefined}
          tabIndex={pick ? 0 : undefined}
          aria-label={a.title}
          onClick={
            pick &&
            ((e) => {
              e.stopPropagation()
              pick(a.id)
            })
          }
          onKeyDown={
            pick &&
            ((e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                pick(a.id)
              }
            })
          }
          onPointerEnter={() => a.onHover?.(a.id)}
          onPointerLeave={() => a.onHover?.(undefined)}
        />
      )}
    </g>
  )
}

// Lines on the minimap, drawn inside the map frame so they zoom with it.
export function MapArrows({ marks, dots = [] }: { marks: ArrowMark[]; dots?: DotMark[] }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className="pointer-events-none absolute inset-0 size-full"
      role="group"
      aria-label="Arrows on the map"
    >
      {marks.map((a) => (
        <Mark key={a.id} a={a} />
      ))}
      {dots.map((d) => (
        <Dot key={d.id} d={d} />
      ))}
    </svg>
  )
}
