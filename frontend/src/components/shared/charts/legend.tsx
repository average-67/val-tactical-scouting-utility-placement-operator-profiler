import type { TipData } from '@/lib/stats/tip'
import { tipOn } from '@/lib/app/tips/tips'
import type { ReactNode } from 'react'
import { APP } from '@/lib/game/app'
import { GREY_UNDER } from '@/lib/stats/shapes'
import { withLeague } from '@/components/shared/pictures/league'
import { cn } from '@/lib/utils'

export const Mark = { area: 'area', dot: 'dot', line: 'line' } as const
export type Mark = (typeof Mark)[keyof typeof Mark]

const SHAPE: Record<Mark, string> = {
  area: 'size-mark',
  dot: 'size-mark rounded-full',
  line: 'h-4 w-line',
}

type LegendItem = {
  name: ReactNode
  look: string | string[]
  mark?: Mark
  tip?: TipData
}

export const fewKey = (unit: string = APP.cases) => `Faded: fewer than ${GREY_UNDER} ${unit}`

type LegendProps = { items: LegendItem[]; few?: string | false; children?: ReactNode }

export const Legend = ({ items, few, children }: LegendProps) => (
  <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
    {items.map(({ name, look, mark = Mark.area, tip }, i) => (
      <span
        key={i}
        {...tipOn(tip)}
        tabIndex={tip ? 0 : undefined}
        className="inline-flex items-center gap-1.5 rounded-xs focus-visible:outline-2 focus-visible:outline-ring"
      >
        <span
          aria-hidden
          className={cn('flex shrink-0', SHAPE[mark], typeof look === 'string' && look)}
        >
          {typeof look !== 'string' &&
            look.map((part) => <span key={part} className={cn('grow', part)} />)}
        </span>
        <span>{withLeague(name)}</span>
      </span>
    ))}
    {few && <span className="few-said">{fewKey(few)}</span>}
    {children}
  </div>
)
