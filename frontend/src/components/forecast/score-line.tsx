import type { Share } from '@/api/generated'
import { APP } from '@/lib/game/app'
import { pct, xOfN } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

type ScoreLineProps = { you: Share; us: Share; unit: string; left: number }

/** You against our forecast, one name each. */
export function ScoreLine({ you, us, unit, left }: ScoreLineProps) {
  const rows = [
    ['You', you, 'bg-chart-2'],
    [APP.name, us, 'bg-bar'],
  ] as const
  const none = left ? `0/${left} ${unit}` : 'No calls yet'
  return (
    <div role="status" className="grid gap-x-8 gap-y-2 text-label sm:grid-cols-2">
      {rows.map(([who, share, fill]) => (
        <div key={who} className="grid grid-cols-[5rem_1fr_auto] items-center gap-3">
          <span className="font-semibold">{who}</span>
          <span aria-hidden className="h-bar overflow-hidden rounded-full bg-foreground/15">
            <span
              className={cn('block h-full rounded-full', fill)}
              style={{ width: `${pct(share)}%` }}
            />
          </span>
          <span className="font-label tabular-nums">{share.total ? xOfN(share, unit) : none}</span>
        </div>
      ))}
    </div>
  )
}
