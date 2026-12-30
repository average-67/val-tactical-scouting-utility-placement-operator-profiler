import type { TipData } from '@/lib/stats/tip'
import { tipOn } from '@/lib/app/tips'
import type { Share } from '@/api/generated'
import { isSmall, live } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

const DEEPEST = 40
const FOCUS = 'focus-visible:outline-2 focus-visible:outline-ring'

type HeatCellProps = {
  share?: Share | null
  tip?: TipData
  heat?: string
  depth?: number
  sm?: boolean
}

export function HeatCell({ share, tip, heat = 'var(--chart-1)', depth = 0 }: HeatCellProps) {
  const box =
    'relative mx-auto grid h-cell-sm w-cell place-content-center rounded-xs bg-track text-center text-section font-medium tabular-nums'
  if (!live(share))
    return (
      <span
        {...tipOn(tip)}
        tabIndex={tip ? 0 : undefined}
        className={cn(box, FOCUS, 'text-muted-foreground')}
      />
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
      {share.count > 0 ? share.count : <span className="sr-only">0</span>}
    </span>
  )
}
