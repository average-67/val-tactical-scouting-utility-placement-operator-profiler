import type { ReactNode } from 'react'
import type { Rate } from '@/api/generated'
import { percent, solid } from '@/lib/rate'
import { cn } from '@/lib/utils'
import { RateText } from './rate'

// Heat fill tops out at 45% of the ink, so foreground text on it stays at 4.5:1 or better in both themes.
const HATCH = 'repeating-linear-gradient(45deg, var(--chart-3) 0 3px, transparent 3px 6px)'

/** Dashboard tile: label, the big value with its x/n, and an optional line against the league. */
export function Kpi({ label, rate, league, leaguePct, note, against = 'league' }: { label: ReactNode; rate: Rate; league?: Rate; leaguePct?: number; note?: ReactNode; against?: string }) {
  const lg = leaguePct ?? (league && solid(league) ? percent(league) : undefined)
  const delta = lg !== undefined && solid(rate) ? percent(rate) - Math.round(lg) : undefined
  const empty = rate.hidden || rate.n === 0
  return (
    <div className="rounded-lg border border-border bg-card shadow-1 p-4">
      <div className="text-label text-muted-foreground">{label}</div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        {empty ? (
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
      <div className="relative mt-2 h-1 rounded-full bg-track">
        {!empty && <div className="bar-fill absolute inset-y-0 left-0 rounded-full bg-chart-1" style={{ width: `${(100 * rate.x) / rate.n}%`, ...(rate.thin ? { background: HATCH } : {}) }} />}
        {lg !== undefined && <span className="absolute -top-1 h-3 w-0.5 bg-brand" style={{ left: `${lg}%` }} title={`${against} ${Math.round(lg)}%`} />}
      </div>
      <div className="mt-2 text-label text-faint">
        {delta !== undefined ? (
          <>
            {/* sign and arrow carry the direction in one ink in both apps; zero has no arrow */}
            <span className="font-medium text-foreground">{delta === 0 ? 'Even' : `${delta > 0 ? '▲' : '▼'} ${Math.abs(delta)} pts`}</span>{' '}
            vs {against} {Math.round(lg!)}%
          </>
        ) : rate.thin && !empty ? (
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
        <div className="grid h-10 place-items-center rounded-sm text-label text-faint" title={rate.hidden ? `too few ${rate.unit} to show` : 'none in this window'}>
          —
        </div>
      </td>
    )
  const p = percent(rate)
  return (
    <td className="p-0.5">
      <div
        className="grid h-10 place-items-center rounded-sm text-label text-foreground"
        style={
          rate.thin
            ? { background: 'repeating-linear-gradient(45deg, var(--input) 0 3px, transparent 3px 6px)' }
            : { background: `color-mix(in srgb, var(--chart-1) ${Math.max(8, Math.round(p * 0.45))}%, var(--card))` }
        }
        title={`${p}%, ${rate.x}/${rate.n} ${rate.unit}${rate.thin ? ', few games' : ''}`}
      >
        <span className="font-medium">{p}%</span>
        <span className="text-caption">
          {rate.x}/{rate.n}
        </span>
      </div>
    </td>
  )
}

export function HeatCellLegend() {
  return (
    <div className="mt-2 flex items-center gap-3 text-caption text-faint">
      <span>0%</span>
      <span className="h-2 w-28 rounded-[2px]" style={{ background: 'linear-gradient(90deg, color-mix(in srgb, var(--chart-1) 8%, var(--card)), color-mix(in srgb, var(--chart-1) 45%, var(--card)))' }} />
      <span>100%</span>
      <span className="ml-3 h-2 w-4 rounded-[2px]" style={{ background: 'repeating-linear-gradient(45deg, var(--input) 0 3px, transparent 3px 6px)' }} />
      <span>fewer than 8 games</span>
      <span className="ml-3">— none or hidden</span>
    </div>
  )
}
