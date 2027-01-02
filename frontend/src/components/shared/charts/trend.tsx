import { pct } from '@/lib/stats/shapes'
import type { TrendPoint } from '@/lib/stats/trend'
import { cn } from '@/lib/utils'

const WIDE = 100
const HIGH = 32
const EDGE = 3

type TrendLineProps = { points: TrendPoint[] }

export function TrendLine({ points }: TrendLineProps) {
  if (points.length === 0) return null
  const top = Math.max(1, ...points.map((p) => pct(p.share)))
  const line = points.map((p, i) => {
    const x = (WIDE * i) / (points.length - 1)
    const y = HIGH - EDGE - ((HIGH - 2 * EDGE) * pct(p.share)) / top
    return `${x},${y}`
  })
  return (
    <svg
      aria-hidden
      data-bar=""
      viewBox={`0 0 ${WIDE} ${HIGH}`}
      preserveAspectRatio="none"
      className="h-6 w-14 shrink-0 self-end overflow-visible text-accent-text"
    >
      <polygon
        points={`0,${HIGH} ${line.join(' ')} ${WIDE},${HIGH}`}
        className="fill-current opacity-15"
      />
      <polyline
        points={line.join(' ')}
        vectorEffect="non-scaling-stroke"
        strokeWidth={1.5}
        className="fill-none stroke-current"
      />
    </svg>
  )
}

type LastResultsProps = { last: boolean[] }

export const LastResults = ({ last }: LastResultsProps) =>
  last.length > 0 && (
    <span aria-hidden data-bar="" className="flex h-5 shrink-0 items-end gap-0.5 self-end">
      {last.map((won, i) => (
        <span
          key={i}
          className={cn('w-1 rounded-[1px]', won ? 'h-full bg-positive' : 'h-2 bg-negative')}
        />
      ))}
    </span>
  )
