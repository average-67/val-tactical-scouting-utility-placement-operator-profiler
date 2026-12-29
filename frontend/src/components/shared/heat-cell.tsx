import type { Share } from '@/api/generated'
import { isSmall, live, percentOf } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

export const Heat = {
  often: 'var(--chart-1)',
  second: 'var(--chart-2)',
  better: 'var(--positive)',
  worse: 'var(--negative)',
} as const
export type Heat = (typeof Heat)[keyof typeof Heat]

const DEEPEST = 50

type HeatCellProps = {
  share?: Share | null
  tip?: string
  heat?: Heat
  /** 0 to 1: how deep the colour is. */
  depth?: number
  /** One count in a small square, the percent only in the tooltip. */
  sm?: boolean
  percentOnly?: boolean
  empty?: string
  className?: string
}

export function HeatCell({
  share,
  tip,
  heat = Heat.often,
  depth = 0,
  sm,
  percentOnly,
  empty = '—',
  className,
}: HeatCellProps) {
  const box = cn(
    'relative grid place-content-center rounded-xs bg-track text-center text-section font-medium tabular-nums',
    sm ? 'mx-auto h-cell-sm w-cell' : 'min-h-cell min-w-16 px-1',
    className,
  )
  if (!live(share))
    return <span className={cn(box, 'text-muted-foreground')}>{sm ? '' : empty}</span>
  const few = isSmall(share)
  const percent = percentOf(share)
  return (
    <span
      data-tip={tip}
      tabIndex={0}
      className={cn(
        box,
        'focus-visible:outline-2 focus-visible:outline-ring',
        few && 'text-muted-foreground',
      )}
      style={
        few || depth <= 0
          ? undefined
          : {
              background: `color-mix(in oklab, ${heat} ${Math.round(DEEPEST * Math.min(1, depth))}%, var(--track))`,
            }
      }
    >
      {sm ? (
        share.count > 0 ? (
          share.count
        ) : (
          <span className="sr-only">0</span>
        )
      ) : (
        <>
          {!few && (
            <span className="block">{percent === 0 && share.count > 0 ? '<1' : percent}%</span>
          )}
          {(few || !percentOnly) && (
            <span className="block text-caption font-normal">
              {share.count}/{share.total}
            </span>
          )}
        </>
      )}
    </span>
  )
}
