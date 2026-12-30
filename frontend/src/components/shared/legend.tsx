import { isLabel, type TipData } from '@/lib/stats/tip'
import { tipOn } from '@/lib/app/tips'
import type { ReactNode } from 'react'
import { APP } from '@/lib/game/app'
import { GREY_UNDER } from '@/lib/stats/shapes'
import { withLeague } from '@/components/shared/league'
import { cn } from '@/lib/utils'

export const Mark = { area: 'area', dot: 'dot', line: 'line' } as const
export type Mark = (typeof Mark)[keyof typeof Mark]

const SHAPE: Record<Mark, string> = {
  area: 'size-mark',
  dot: 'size-mark rounded-full',
  line: 'h-4 w-line',
}

export const LEAGUE_DOT = 'border-2 border-chart-5 bg-card'

export type LegendItem = { name: ReactNode; look: string; mark?: Mark; tip?: TipData }

export const fewKey = (unit: string = APP.cases) => `Faded: fewer than ${GREY_UNDER} ${unit}`

type LegendProps = { items: LegendItem[]; few?: string | false; children?: ReactNode }

export const Legend = ({ items, few, children }: LegendProps) => (
  <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
    {items.map(({ name, look, mark = Mark.area, tip }, i) => {
      const own = <span aria-hidden className={cn('shrink-0', SHAPE[mark], look)} />
      return (
        <span
          key={i}
          {...tipOn(typeof tip === 'string' && isLabel(tip) ? { title: tip, picture: own } : tip)}
          tabIndex={tip ? 0 : undefined}
          className="inline-flex items-center gap-1.5 rounded-xs focus-visible:outline-2 focus-visible:outline-ring"
        >
          {own}
          <span>{withLeague(name)}</span>
        </span>
      )
    })}
    {few && <span className="few-said">{fewKey(few)}</span>}
    {children}
  </div>
)
