import type { Rate } from '@/api/generated'
import { percent } from '@/lib/rate'
import { cn } from '@/lib/utils'

export function RateText({ rate, className, compact }: { rate: Rate; className?: string; compact?: boolean }) {
  if (rate.hidden || rate.n === 0) {
    // the unit of the count itself (rounds, maps, casts), so the reason matches the number it stands in for
    const text = rate.hidden ? `too few ${rate.unit} to publish` : 'none in this window'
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
