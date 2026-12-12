import { useEffect, useState } from 'react'
import type { Rate } from '@/api/generated'
import { percent } from '@/lib/rate'
import { cn } from '@/lib/utils'

/** A rate as the design system shows it: value, then x/n on the same baseline; four states from the API. */
/** compact: for dense grids where the unit is in the header; the empty states shrink to a dash with a tooltip. */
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
      <span className={rate.thin ? 'text-faint' : 'font-medium'}><CountUp to={percent(rate)} />%</span>{' '}
      <span className="xn">
        {rate.x}/{rate.n}
        {!compact && ` ${rate.unit}`}
      </span>
    </span>
  )
}

/** Bar for a share in the game's first chart colour, growing in pixel steps. */
export function RateBar({ rate }: { rate: Rate }) {
  const width = rate.n ? (100 * rate.x) / rate.n : 0
  return (
    <span className="mr-3 inline-block h-1.5 w-20 overflow-hidden rounded-[2px] bg-track align-middle">
      <span className="bar-fill block h-full bg-chart-1" style={{ width: `${width}%` }} />
    </span>
  )
}

/** Counts up to a value on mount: the number lands like a scoreboard. */
function CountUp({ to }: { to: number }) {
  const [v, setV] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? to : 0))
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let i = 0
    const id = setInterval(() => {
      i += 1
      setV(Math.round((to * i) / 8))
      if (i >= 8) clearInterval(id)
    }, 40)
    return () => clearInterval(id)
  }, [to])
  return <>{v}</>
}
