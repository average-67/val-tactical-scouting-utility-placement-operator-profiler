import type { ReactNode } from 'react'
import type { Rate } from '@/api/generated'
import { percent, solid } from '@/lib/rate'
import { cn } from '@/lib/utils'
import { RateText } from './rate'

/** Dashboard tile: label, the big value with its x/n, and an optional line against the league. */
export function Kpi({ label, rate, league, note, against = 'league' }: { label: string; rate: Rate; league?: Rate; note?: ReactNode; against?: string }) {
  const delta = league && solid(rate) && solid(league) ? percent(rate) - percent(league) : undefined
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="text-label text-muted-foreground">{label}</div>
      <div className="mt-2 flex items-baseline gap-2">
        {rate.hidden || rate.n === 0 ? (
          <RateText rate={rate} />
        ) : (
          <>
            <span className={cn('text-kpi leading-none font-semibold', rate.thin && 'text-faint')}>{percent(rate)}%</span>
            <span className="xn">
              {rate.x}/{rate.n} {rate.unit}
            </span>
          </>
        )}
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-[2px] bg-track">
        <div className="bar-fill h-full bg-chart-1" style={{ width: `${rate.n ? (100 * rate.x) / rate.n : 0}%` }} />
      </div>
      <div className="mt-2 text-label text-faint">
        {delta !== undefined ? (
          <>
            <span className={delta >= 0 ? 'text-brand-2' : 'text-side-2'}>
              {delta >= 0 ? '▲' : '▼'} {Math.abs(delta)} pts
            </span>{' '}
            vs {against} {percent(league!)}%
          </>
        ) : rate.thin ? (
          'Few games: no verdict'
        ) : (
          note
        )}
      </div>
    </div>
  )
}

/** Heatmap cell: shade by the rate, only when there are enough games; thin cells are hatched. */
export function HeatCell({ rate }: { rate: Rate }) {
  if (rate.hidden || rate.n === 0)
    return (
      <td className="p-0.5">
        <div className="grid h-10 place-items-center rounded-sm text-label text-faint" title={rate.hidden ? 'hidden: too few games to publish' : 'none in this window'}>
          —
        </div>
      </td>
    )
  const p = percent(rate)
  return (
    <td className="p-0.5">
      <div
        className="grid h-10 place-items-center rounded-sm text-label"
        style={
          rate.thin
            ? { background: 'repeating-linear-gradient(45deg, var(--track) 0 3px, transparent 3px 6px)' }
            : { background: `color-mix(in srgb, var(--chart-1) ${Math.max(8, p)}%, var(--card))`, color: p > 55 ? 'var(--primary-foreground)' : undefined }
        }
        title={`${p}% · ${rate.x}/${rate.n} ${rate.unit}${rate.thin ? ' · few games' : ''}`}
      >
        <span className="font-medium">{p}%</span>
        <span className="font-mono text-caption opacity-80">
          {rate.x}/{rate.n}
        </span>
      </div>
    </td>
  )
}

export function HeatLegend() {
  return (
    <div className="mt-2 flex items-center gap-3 text-caption text-faint">
      <span>0%</span>
      <span className="h-2 w-28 rounded-[2px]" style={{ background: 'linear-gradient(90deg, var(--card), var(--chart-1))' }} />
      <span>100%</span>
      <span className="ml-3 h-2 w-4 rounded-[2px]" style={{ background: 'repeating-linear-gradient(45deg, var(--track) 0 3px, transparent 3px 6px)' }} />
      <span>fewer than 8 games</span>
      <span className="ml-3">— none or hidden</span>
    </div>
  )
}
