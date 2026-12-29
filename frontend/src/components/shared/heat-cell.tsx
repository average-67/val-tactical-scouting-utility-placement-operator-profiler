import type { Share } from '@/api/generated'
import { fraction, isSmall, live, percentText } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

export const Heat = {
  often: 'var(--chart-1)',
  second: 'var(--chart-2)',
  better: 'var(--positive)',
  worse: 'var(--negative)',
} as const
export type Heat = (typeof Heat)[keyof typeof Heat]

const DEEPEST = 50
const FOCUS = 'focus-visible:outline-2 focus-visible:outline-ring'

type HeatCellProps = {
  share?: Share | null
  tip?: string
  heat?: Heat
  depth?: number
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
    return (
      <span
        data-tip={tip}
        tabIndex={tip ? 0 : undefined}
        className={cn(box, FOCUS, 'text-muted-foreground')}
      >
        {sm ? '' : empty}
      </span>
    )
  const few = isSmall(share)
  return (
    <span
      data-tip={tip}
      tabIndex={0}
      className={cn(box, FOCUS, few && 'text-muted-foreground')}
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
          {!few && <span className="block">{percentText(share)}</span>}
          {(few || !percentOnly) && (
            <span className="block text-caption font-normal">{fraction(share)}</span>
          )}
        </>
      )}
    </span>
  )
}
