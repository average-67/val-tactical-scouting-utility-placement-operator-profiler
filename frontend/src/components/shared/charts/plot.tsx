import { type ReactNode } from 'react'
import type { Go } from '@/lib/nav/go'
import type { TipCard } from '@/lib/stats/tip'
import { rowOf } from '@/lib/stats/tip-cards'
import { wholePercent } from '@/lib/stats/shapes'
import { tipOn } from '@/lib/app/tips/tips'
import { useArrival } from '@/hooks/screen/use-arrival'
import { cn } from '@/lib/utils'
import { GoLink } from '@/components/shared/layout/go'
import { Legend } from '@/components/shared/charts/legend'

type PlotItem = {
  key: string
  values: number[]
  picture?: ReactNode
  name: ReactNode
  note?: ReactNode
  tip: TipCard
  barTips: TipCard[]
  noteTip?: TipCard
  go?: Go
  onTop?: number[]
  few?: boolean[]
}

const allOf = (
  { tip, barTips, noteTip }: Pick<PlotItem, 'tip' | 'barTips' | 'noteTip'>,
  bars: PlotProps['bars'],
): TipCard => ({
  ...tip,
  parts: [
    ...barTips.flatMap((card, i) => [
      { ...rowOf(card), look: bars[i]?.look },
      ...(card.rows ?? []),
    ]),
    ...(noteTip ? [rowOf(noteTip)] : []),
  ],
})

const breakable = (note: ReactNode) =>
  typeof note === 'string' ? note.replace('/', '/\u200b') : note

type PlotProps = {
  label: string
  bars: { name: ReactNode; look: string }[]
  items: PlotItem[]
  note?: ReactNode
  most?: number
  chosen?: string
  percent?: boolean
}

const NUMBER = '1.25rem'

const ROWS = [
  [3, 'auto-cols-fr grid-flow-col'],
  [5, 'grid-cols-3 @2xs:grid-flow-col @2xs:auto-cols-fr @2xs:grid-cols-none'],
  [6, 'grid-cols-3 @md:grid-flow-col @md:auto-cols-fr @md:grid-cols-none'],
  [
    Infinity,
    'grid-cols-3 @2xs:grid-cols-4 @[40rem]:grid-flow-col @[40rem]:auto-cols-fr @[40rem]:grid-cols-none',
  ],
] as const
const rowsFor = (things: number) => ROWS.find(([most]) => things <= most)![1]

export function Plot({ label, bars, items, note, most: beside = 1, chosen, percent }: PlotProps) {
  const at = useArrival<HTMLDivElement>(chosen)
  const most = Math.max(beside, ...items.flatMap((it) => it.values))
  return (
    <div ref={at} className="flex flex-col only:h-full">
      {(bars.length > 1 || !percent || note) && (
        <Legend items={bars}>{note && <span className="ml-auto">{note}</span>}</Legend>
      )}
      <ul
        aria-label={label}
        className={cn(
          'grid grow auto-rows-[minmax(9rem,1fr)_auto] gap-x-1 gap-y-5 @md:gap-x-2',
          rowsFor(items.length),
        )}
      >
        {items.map(({ key, values, picture, name, note: from, go, onTop, few, ...it }) => (
          <li
            key={key}
            {...tipOn(allOf(it, bars))}
            aria-current={key === chosen || undefined}
            tabIndex={go ? undefined : 0}
            className={cn(
              key === chosen && 'chosen',
              'relative row-span-2 grid min-w-0 grid-cols-1 grid-rows-subgrid justify-items-center gap-y-2 rounded-md py-1 focus-visible:outline-2 focus-visible:outline-ring',
              go && 'row-live',
            )}
          >
            <span className="flex h-full items-end">
              {values.map((value, bar) => (
                <span
                  key={bar}
                  {...tipOn(it.barTips[bar])}
                  className="flex h-full flex-col items-center justify-end gap-1 px-0.5 @md:px-1.25"
                >
                  <span
                    className={cn(
                      'text-caption tabular-nums',
                      percent && !few?.[bar]
                        ? 'text-body font-semibold text-foreground'
                        : 'text-muted-foreground',
                    )}
                  >
                    {percent ? wholePercent(value) : Math.round(value)}
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      'glide relative overflow-hidden rounded-t-xs',
                      percent ? 'w-3 @md:w-4' : 'w-1 @md:w-1.5',
                      bars[bar]?.look,
                      few?.[bar] && 'opacity-few',
                    )}
                    style={{ height: `calc((100% - ${NUMBER}) * ${value / most})` }}
                  >
                    {!!onTop?.[bar] && (
                      <>
                        <span className="absolute inset-0 bg-black/55" />
                        <span
                          className={cn(
                            'absolute inset-x-0 bottom-0 rounded-t-xs',
                            bars[bar]?.look,
                          )}
                          style={{ height: `${100 - (100 * onTop[bar]) / value}%` }}
                        />
                      </>
                    )}
                  </span>
                </span>
              ))}
            </span>
            <span className="grid w-full grid-cols-1 content-start justify-items-center gap-1.5 border-t border-border pt-2.5 text-center">
              {picture}
              <span className="-mx-1 max-w-[calc(100%+0.5rem)] text-label font-semibold tracking-tight break-words">
                <GoLink go={go} whole>
                  {name}
                </GoLink>
              </span>
              {from && (
                <span {...tipOn(it.noteTip)} className="xn">
                  {breakable(from)}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
