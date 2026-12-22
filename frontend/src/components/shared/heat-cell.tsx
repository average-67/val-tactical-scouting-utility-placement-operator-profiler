import type { Share } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { isSmall, live, percentOf } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

type HeatCellProps = {
  share?: Share
  top: number
  tip: string
  empty?: boolean
}

export function HeatCell({ share, top, tip, empty }: HeatCellProps) {
  if (!share || !live(share))
    return <td className="h-12 rounded-sm bg-track text-faint">{empty ? '' : '—'}</td>
  const small = isSmall(share)
  const pct = percentOf(share)
  return (
    <Tip tip={tip}>
      <td
        tabIndex={0}
        className={cn(
          'h-12 min-w-16 rounded-sm px-1 tabular-nums focus-visible:outline-2 focus-visible:outline-ring',
          small && 'bg-track text-muted-foreground',
        )}
        style={
          small
            ? undefined
            : {
                background: `color-mix(in oklab, var(--chart-1) ${Math.round((70 * pct) / Math.max(top, 1))}%, var(--track))`,
              }
        }
      >
        {!small && <span className="block font-medium">{pct}%</span>}
        <span className="block text-caption text-muted-foreground">
          {share.count} of {share.total}
        </span>
      </td>
    </Tip>
  )
}
