import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import type { Go } from '@/lib/nav/go'
import { fraction, isSmall, pct, percentText, solid } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { GoLink } from './go'
import { Legend, type LegendItem } from './legend'

type PlotItem = {
  key: string
  /** one for each bar */
  values: number[]
  picture?: ReactNode
  name: ReactNode
  /** what the bars were counted from */
  note?: ReactNode
  tip: string
  go?: Go
}

/** A long count may break after its slash. */
const breakable = (note: ReactNode) =>
  typeof note === 'string' ? note.replace('/', '/\u200b') : note

type PlotProps = {
  label: string
  bars: Pick<LegendItem, 'name' | 'look'>[]
  items: PlotItem[]
  /** said beside the names of the bars */
  note?: ReactNode
}

const NUMBER = '1.25rem' // over the highest bar

/** One row where every name has room, else rows of three or four: the class up to so many things. */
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

/** Counts side by side: up to three thin upright bars for up to eight things. They grow with the tile. */
export function Plot({ label, bars, items, note }: PlotProps) {
  const most = Math.max(1, ...items.flatMap((it) => it.values))
  return (
    <div className="flex flex-col only:h-full">
      <Legend items={bars}>{note && <span className="ml-auto">{note}</span>}</Legend>
      <ul
        aria-label={label}
        className={cn(
          'grid grow auto-rows-[minmax(9rem,1fr)_auto] gap-x-1 gap-y-5 @md:gap-x-2',
          rowsFor(items.length),
        )}
      >
        {items.map(({ key, values, picture, name, note: from, tip, go }) => (
          <li
            key={key}
            data-tip={tip}
            tabIndex={go ? undefined : 0}
            className={cn(
              'relative row-span-2 grid min-w-0 grid-cols-1 grid-rows-subgrid justify-items-center gap-y-2 rounded-md py-1 focus-visible:outline-2 focus-visible:outline-ring',
              go && 'row-live',
            )}
          >
            <span className="flex h-full items-end gap-1 @md:gap-2.5">
              {values.map((value, bar) => (
                <span key={bar} className="flex h-full flex-col items-center justify-end gap-1">
                  <span className="text-caption text-muted-foreground tabular-nums">
                    {Math.round(value)}
                  </span>
                  <span
                    aria-hidden
                    className={cn('glide w-1 rounded-t-xs @md:w-1.5', bars[bar]?.look)}
                    style={{ height: `calc((100% - ${NUMBER}) * ${value / most})` }}
                  />
                </span>
              ))}
            </span>
            <span className="grid w-full grid-cols-1 content-start justify-items-center gap-1 border-t border-border pt-2.5 text-center">
              {picture}
              <span className="max-w-full text-label font-semibold break-words">
                <GoLink go={go} whole>
                  {name}
                </GoLink>
              </span>
              {from && <span className="xn">{breakable(from)}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

type MirrorRow = {
  key: string
  label: string
  icon?: ReactNode
  note?: ReactNode
  left: ShareValue
  right: ShareValue
  go?: Go
}

type MirrorProps = {
  label: string
  /** what is done to them, and what they do */
  names: [left: string, right: string]
  rows: MirrorRow[]
  unit: string
}

const LONGEST = 55 // percent of its half, the number stands beside it
const LOOKS = ['bg-chart-2', 'bg-chart-1']

/** Two shares that pull against each other: one to the left of the middle, one to the right. */
export function Mirror({ label, names, rows, unit }: MirrorProps) {
  const most = Math.max(1, ...rows.flatMap((r) => [pct(r.left), pct(r.right)]))
  const few = rows.some((r) => isSmall(r.left) || isSmall(r.right))
  return (
    <div className="flex flex-col only:h-full">
      <Legend items={names.map((name, i) => ({ name, look: LOOKS[i]! }))} few={few && unit} />
      <ul aria-label={label} className="grid grow content-between gap-2">
        {rows.map((r) => (
          <li
            key={r.key}
            data-tip={tip(
              r.label,
              `${names[0]}: ${gamesLine(r.left, unit)}`,
              `${names[1]}: ${gamesLine(r.right, unit)}`,
            )}
            tabIndex={r.go ? undefined : 0}
            className={cn(
              'relative -mx-1.5 grid grid-cols-[minmax(0,8rem)_1fr] items-center gap-2 rounded-md px-1.5 focus-visible:outline-2 focus-visible:outline-ring',
              r.go && 'row-live',
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              {r.icon}
              <span className="min-w-0">
                <span className="font-semibold break-words">
                  <GoLink go={r.go} whole>
                    {r.label}
                  </GoLink>
                </span>
                {r.note && <span className="xn block">{r.note}</span>}
              </span>
            </span>
            <span className="grid grid-cols-2">
              {[r.left, r.right].map((s, right) => (
                <span
                  key={right}
                  className={cn(
                    'flex items-center gap-2 py-1.5',
                    right ? 'border-l border-foreground/40' : 'flex-row-reverse text-right',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn('bar-fill h-bar', LOOKS[right], isSmall(s) && 'opacity-few')}
                    style={{ width: `${(LONGEST * pct(s)) / most}%` }}
                  />
                  <span className="grid leading-4 tabular-nums">
                    {!isSmall(s) && (
                      <span className="font-label text-label font-bold">{percentText(s)}</span>
                    )}
                    <span className="text-caption text-muted-foreground">{fraction(s)}</span>
                  </span>
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

const TICKS = 44

type RingProps = {
  share: ShareValue
  label: string
  unit: string
  /** the same share for everyone else: a longer tick, and a line under the number */
  league?: ShareValue | null
  /** the class that fills the ticks, for a side */
  look?: string
  /** the page of what the ring is named after, or what a press picks on this page */
  go?: Go
  onPick?: () => void
  on?: boolean
}

/** The one share a tile is about, as a ring of ticks like the scope of the logo. */
export function Ring({ share, label, unit, league, look = 'fill-bar', go, onPick, on }: RingProps) {
  const lit = Math.round((TICKS * pct(share)) / 100)
  const other = solid(league) ? league : undefined
  const at = other && Math.round((TICKS * pct(other)) / 100) % TICKS
  const about = tip(label, gamesLine(share, unit), againstLine(share, other, 'the league', unit))
  const box =
    'relative grid aspect-square w-full max-w-36 place-items-center focus-visible:outline-2 focus-visible:outline-ring'
  const inner = (
    <>
      <svg
        aria-hidden
        viewBox="-50 -50 100 100"
        className={cn('absolute', onPick ? 'inset-2' : 'inset-0')}
      >
        {Array.from({ length: TICKS }, (_, i) => (
          <rect
            key={i}
            x={-1.6}
            y={-49}
            width={3.2}
            height={i === at ? 14 : 9}
            transform={`rotate(${(360 * i) / TICKS})`}
            className={
              i === at
                ? 'fill-foreground'
                : i < lit
                  ? cn(look, isSmall(share) && 'opacity-few')
                  : 'fill-foreground/12'
            }
          />
        ))}
      </svg>
      <span className="grid justify-items-center text-center">
        <span className="max-w-[5.5rem] text-label leading-4 text-muted-foreground">
          <GoLink go={go} whole className="block">
            {label}
          </GoLink>
        </span>
        {!isSmall(share) && (
          <span className="font-label text-kpi font-bold">{percentText(share)}</span>
        )}
        <span className={isSmall(share) ? 'font-label text-kpi-sm font-bold' : 'xn'}>
          {share.total ? fraction(share) : `no ${unit}`}
        </span>
        {other && <span className="xn">league {percentText(other)}</span>}
      </span>
    </>
  )
  return onPick ? (
    <button
      type="button"
      aria-pressed={!!on}
      data-tip={about}
      onClick={onPick}
      className={cn(box, 'press rounded-md')}
    >
      {inner}
    </button>
  ) : (
    <div
      data-tip={about}
      tabIndex={go ? undefined : 0}
      className={cn(box, 'rounded-full', go && 'row-live')}
    >
      {inner}
    </div>
  )
}
