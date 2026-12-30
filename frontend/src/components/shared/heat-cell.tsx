import type { TipData } from '@/lib/stats/tip'
import { tipOn } from '@/lib/app/tips'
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

const DEEPEST = 40
const FOCUS = 'focus-visible:outline-2 focus-visible:outline-ring'

type HeatCellProps = {
  share?: Share | null
  tip?: TipData
  /** one of `Heat`, or the colour of a kind */
  heat?: string
  depth?: number
  sm?: boolean
}

export function HeatCell({ share, tip, heat = Heat.often, depth = 0, sm }: HeatCellProps) {
  const box = cn(
    'relative grid place-content-center rounded-xs bg-track text-center text-section font-medium tabular-nums',
    sm ? 'mx-auto h-cell-sm w-cell' : 'min-h-cell min-w-16 px-1',
  )
  if (!live(share))
    return (
      <span
        {...tipOn(tip)}
        tabIndex={tip ? 0 : undefined}
        className={cn(box, FOCUS, 'text-muted-foreground')}
      >
        {sm ? '' : '0%'}
      </span>
    )
  const few = isSmall(share)
  return (
    <span
      {...tipOn(tip)}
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
          <span className="block">{percentText(share)}</span>
          <span className="count block text-caption font-normal">{fraction(share)}</span>
        </>
      )}
    </span>
  )
}
