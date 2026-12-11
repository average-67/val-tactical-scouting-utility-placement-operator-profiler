import type { Rate } from '@/api/generated'
import { percent } from '@/lib/rate'
import { cn } from '@/lib/utils'

/** A rate as the design system shows it: value, then x/n on the same baseline; four states from the API. */
/** compact: for dense grids where the unit is in the header; the empty states shrink to a dash with a tooltip. */
export function RateText({ rate, className, compact }: { rate: Rate; className?: string; compact?: boolean }) {
  if (rate.hidden || rate.n === 0) {
    const text = rate.hidden ? 'hidden: too few games to publish' : 'none in this window'
    return (
      <span className={cn('text-label text-faint', className)} title={text}>
        {compact ? '—' : text}
      </span>
    )
  }
  const range =
    rate.low !== null && rate.high !== null ? `Likely between ${Math.round(rate.low * 100)}% and ${Math.round(rate.high * 100)}%` : undefined
  return (
    <span className={cn('whitespace-nowrap', className)} title={rate.thin ? 'Few games: no verdict' : range}>
      <span className={rate.thin ? 'text-faint' : 'font-medium'}>{percent(rate)}%</span>{' '}
      <span className="xn">
        {rate.x}/{rate.n}
        {!compact && ` ${rate.unit}`}
      </span>
    </span>
  )
}

/** Neutral bar for a share; colour is kept for sides and the one highlight. */
export function RateBar({ rate }: { rate: Rate }) {
  const width = rate.n ? (100 * rate.x) / rate.n : 0
  return (
    <span className="mr-3 inline-block h-1.5 w-20 overflow-hidden rounded-[2px] bg-track align-middle">
      <span className="block h-full bg-chart-1" style={{ width: `${width}%` }} />
    </span>
  )
}
