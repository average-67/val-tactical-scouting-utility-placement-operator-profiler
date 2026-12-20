import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { isSmall, live, percentOf, percentText, solid } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { Hint, Tip } from './hint'
import { Share } from './share'
import { TableCell } from '@/components/ui/table'
import { Card } from '@/components/ui/card'

const HATCH = 'repeating-linear-gradient(45deg, var(--chart-3) 0 3px, transparent 3px 6px)'

type KpiProps = {
  label: ReactNode
  share: ShareValue
  unit: string
  league?: ShareValue
  leaguePct?: number
  note?: ReactNode
  baseline?: string
}

export function Kpi({ label, share, unit, league, leaguePct, note, baseline }: KpiProps) {
  const name = baseline ?? 'league'
  const lg = leaguePct ?? (league && solid(league) ? percentOf(league) : undefined)
  const delta = lg !== undefined && solid(share) ? percentOf(share) - Math.round(lg) : undefined
  const empty = !live(share)
  return (
    <Card className="shadow-1 p-4">
      <div className="text-label text-muted-foreground">
        {note ? (
          <Hint side="right" tip={note}>
            {label}
          </Hint>
        ) : (
          label
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        {empty ? (
          <Share share={share} unit={unit} />
        ) : (
          <>
            <span
              className={cn('text-kpi leading-none font-semibold', isSmall(share) && 'text-faint')}
            >
              {percentText(share)}
            </span>
            <span className="xn">
              {share.count} of {share.total} {unit}
            </span>
          </>
        )}
      </div>
      <div className="relative mt-2 h-1 rounded-full bg-track">
        {!empty && (
          <div
            className="bar-fill absolute inset-y-0 left-0 rounded-full bg-chart-1"
            style={{
              width: `${(100 * share.count) / share.total}%`,
              ...(isSmall(share) ? { background: HATCH } : {}),
            }}
          />
        )}
        {lg !== undefined && (
          <Tip tip={delta === undefined ? `${name} ${Math.round(lg)}%` : undefined}>
            <span className="absolute -top-1 h-3 w-0.5 bg-brand" style={{ left: `${lg}%` }} />
          </Tip>
        )}
      </div>
      <div className="mt-2 text-label text-faint">
        {delta !== undefined ? (
          <>
            <span className="font-medium text-foreground">
              {delta === 0 ? 'Even' : `${delta > 0 ? '▲' : '▼'} ${Math.abs(delta)} pts`}
            </span>{' '}
            vs {name} {Math.round(lg!)}%
          </>
        ) : (
          isSmall(share) && !empty && 'Few games: no verdict.'
        )}
      </div>
    </Card>
  )
}

type HeatCellProps = { share: ShareValue }

export function HeatCell({ share }: HeatCellProps) {
  if (!live(share))
    return (
      <TableCell className="p-0.5">
        <Tip tip="none in this window">
          <div className="grid h-10 place-items-center rounded-sm text-label text-faint">—</div>
        </Tip>
      </TableCell>
    )
  const p = percentOf(share)
  return (
    <TableCell className="p-0.5">
      <div
        className="grid h-10 place-items-center rounded-sm text-label text-foreground"
        style={
          isSmall(share)
            ? {
                background:
                  'repeating-linear-gradient(45deg, var(--input) 0 3px, transparent 3px 6px)',
              }
            : {
                background: `color-mix(in srgb, var(--chart-1) ${Math.max(8, Math.round(p * 0.45))}%, var(--card))`,
              }
        }
      >
        <span className="font-medium">{p}%</span>
        <span className="text-caption">
          {share.count} of {share.total}
        </span>
      </div>
    </TableCell>
  )
}

export function HeatCellLegend() {
  return (
    <div className="mt-2 flex items-center gap-3 text-caption text-faint">
      <span>0%</span>
      <span
        className="h-2 w-28 rounded-[2px]"
        style={{
          background:
            'linear-gradient(90deg, color-mix(in srgb, var(--chart-1) 8%, var(--card)), color-mix(in srgb, var(--chart-1) 45%, var(--card)))',
        }}
      />
      <span>100%</span>
      <span
        className="ml-3 h-2 w-4 rounded-[2px]"
        style={{
          background: 'repeating-linear-gradient(45deg, var(--input) 0 3px, transparent 3px 6px)',
        }}
      />
      <span>fewer than 8 games</span>
      <span className="ml-3">— none</span>
    </div>
  )
}
