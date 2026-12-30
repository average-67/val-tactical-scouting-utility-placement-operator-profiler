import type { TipCard } from '@/lib/stats/tip'
import { tipOn } from '@/lib/app/tips'
import { type ReactNode, useState } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import type { Go } from '@/lib/nav/go'
import { countText, fraction, isSmall, pct, percentText, solid, unitOf } from '@/lib/stats/shapes'
import { rowOf, shareCard, shareRow } from '@/lib/stats/tip-cards'
import { useArrival } from '@/hooks/use-arrival'
import { withLeague } from '@/components/shared/league'
import { cn } from '@/lib/utils'
import { GoLink } from './go'
import { Legend, type LegendItem } from './legend'

type PlotItem = {
  key: string
  /** one for each bar */
  values: number[]
  picture?: ReactNode
  name: ReactNode
  note?: ReactNode
  tip: TipCard
  /** one for each bar */
  barTips: TipCard[]
  noteTip?: TipCard
  go?: Go
  onTop?: number[]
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
  bars: Pick<LegendItem, 'name' | 'look'>[]
  items: PlotItem[]
  /** said beside the names of the bars */
  note?: ReactNode
  most?: number
  chosen?: string
}

const NUMBER = '1.25rem' // over the highest bar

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
export function Plot({ label, bars, items, note, most: beside = 1, chosen }: PlotProps) {
  const at = useArrival<HTMLDivElement>(chosen)
  const most = Math.max(beside, ...items.flatMap((it) => it.values))
  return (
    <div ref={at} className="flex flex-col only:h-full">
      <Legend items={bars}>{note && <span className="ml-auto">{note}</span>}</Legend>
      <ul
        aria-label={label}
        className={cn(
          'grid grow auto-rows-[minmax(9rem,1fr)_auto] gap-x-1 gap-y-5 @md:gap-x-2',
          rowsFor(items.length),
        )}
      >
        {items.map(({ key, values, picture, name, note: from, go, onTop, ...it }) => (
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
                  <span className="text-caption text-muted-foreground tabular-nums">
                    {Math.round(value)}
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      'glide relative w-1 overflow-hidden rounded-t-xs @md:w-1.5',
                      bars[bar]?.look,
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
              <span className="max-w-full text-label font-semibold break-words">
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
  names: [left: string, right: string]
  rows: MirrorRow[]
  unit: string
}

const sidesOf = ({ left, right }: MirrorRow) => [left, right]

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
            {...tipOn({
              title: r.label,
              parts: sidesOf(r).map((s, i) => shareRow(names[i]!, s, { unit, look: LOOKS[i] })),
            })}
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
              {sidesOf(r).map((s, right) => (
                <span
                  key={right}
                  {...tipOn(shareCard(names[right]!, s, { unit }))}
                  className={cn(
                    'flex items-center gap-2 py-1.5',
                    right ? 'border-l border-foreground/40' : 'flex-row-reverse text-right',
                  )}
                >
                  <span
                    aria-hidden
                    data-bar=""
                    className={cn('bar-fill h-bar', LOOKS[right], isSmall(s) && 'opacity-few')}
                    style={{ width: `${(LONGEST * pct(s)) / most}%` }}
                  />
                  <span className="grid leading-4 tabular-nums">
                    <span
                      className={cn(
                        'font-label text-label font-bold',
                        isSmall(s) && 'text-muted-foreground',
                      )}
                    >
                      {percentText(s)}
                    </span>
                    <span className="count text-caption text-muted-foreground">{fraction(s)}</span>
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
const UNLIT = 'fill-foreground/12'

type TicksProps = { lookOf: (tick: number) => string; long?: number; className: string }

const Ticks = ({ lookOf, long, className }: TicksProps) => (
  <svg aria-hidden data-bar="" viewBox="-50 -50 100 100" className={cn('absolute', className)}>
    {Array.from({ length: TICKS }, (_, i) => (
      <rect
        key={i}
        x={-1.6}
        y={-49}
        width={3.2}
        height={i === long ? 14 : 9}
        transform={`rotate(${(360 * i) / TICKS})`}
        className={i === long ? 'fill-foreground' : lookOf(i)}
      />
    ))}
  </svg>
)

type RingNumbersProps = { share: ShareValue; league?: ShareValue | null; unit: string }

const RingNumbers = ({ share, league, unit }: RingNumbersProps) => (
  <>
    <span className={cn('font-label font-bold', isSmall(share) ? 'text-kpi-sm' : 'text-kpi')}>
      {percentText(share)}
    </span>
    <span className={cn('xn', share.total && 'count')}>
      {share.total ? fraction(share) : `no ${unit}`}
    </span>
    {solid(league) && (
      <span className="xn leading-4">{withLeague(`league ${percentText(league)}`)}</span>
    )}
  </>
)

type RingProps = {
  share: ShareValue
  label: string
  unit: string
  /** the same share for everyone else: a longer tick, and a line under the number */
  league?: ShareValue | null
  /** the class that fills the ticks, when the tone of the tile would say the wrong thing */
  look?: string
  go?: Go
  onPick?: () => void
  on?: boolean
}

/** The one share a tile is about, as a ring of ticks like the scope of the logo. */
export function Ring({ share, label, unit, league, look = 'fill-bar', go, onPick, on }: RingProps) {
  const lit = Math.round((TICKS * pct(share)) / 100)
  const other = solid(league) ? league : undefined
  const at = other && Math.round((TICKS * pct(other)) / 100) % TICKS
  const about = shareCard(label, share, { unit, league: other })
  const box =
    'relative grid aspect-square w-full max-w-36 place-items-center focus-visible:outline-2 focus-visible:outline-ring'
  const inner = (
    <>
      <Ticks
        lookOf={(i) => (i < lit ? cn(look, isSmall(share) && 'opacity-few') : UNLIT)}
        long={at}
        className={onPick ? 'inset-2' : 'inset-0'}
      />
      <span className="grid justify-items-center text-center">
        <span className="max-w-[5.5rem] text-label leading-4 text-muted-foreground">
          <GoLink go={go} whole className="block">
            {label}
          </GoLink>
        </span>
        <RingNumbers share={share} league={other} unit={unit} />
      </span>
    </>
  )
  return onPick ? (
    <button
      type="button"
      aria-pressed={!!on}
      {...tipOn(about)}
      onClick={onPick}
      className={cn(box, 'press rounded-md')}
    >
      {inner}
    </button>
  ) : (
    <div
      {...tipOn(about)}
      tabIndex={go ? undefined : 0}
      className={cn(box, 'rounded-full', go && 'row-live')}
    >
      {inner}
    </div>
  )
}

type RingPart = {
  key: string
  name: string
  share: ShareValue
  league?: ShareValue | null
  look: string
  hint?: string
}

const endsOf = (parts: ShareValue[]) => {
  let sum = 0
  return parts.map((s) => Math.round((TICKS * (sum += s.count)) / s.total))
}

type SplitRingProps = { label: string; unit: string; parts: RingPart[] }

export function SplitRing({ label, unit, parts }: SplitRingProps) {
  const [chosen, setChosen] = useState<string>()
  const whole = parts[0]!.share
  const ends = endsOf(parts.map((p) => p.share))
  const lookOf = (tick: number) => {
    const part = parts[ends.findIndex((end) => tick < end)]
    if (!part) return UNLIT
    const dim = chosen !== undefined && chosen !== part.key
    return cn(
      'fill-current transition-opacity',
      part.look,
      isSmall(whole) && 'opacity-few',
      dim && 'opacity-20',
    )
  }
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-4 text-center">
      <div className="relative grid size-36 shrink-0 place-items-center">
        <Ticks lookOf={lookOf} className="inset-0" />
        <span className="grid justify-items-center">
          <span className="text-label leading-4 text-muted-foreground">{label}</span>
          <span className="font-label text-kpi font-bold">{countText(whole.total)}</span>
          <span className="xn">{unitOf(whole.total, unit)}</span>
        </span>
      </div>
      <ul aria-label={label} className="grid min-w-64 flex-1 grid-cols-3 gap-x-2">
        {parts.map(({ key, name, share, league, look, hint }) => (
          <li
            key={key}
            {...tipOn(shareCard(name, share, { unit, league, hint }))}
            tabIndex={0}
            onPointerEnter={() => setChosen(key)}
            onPointerLeave={() => setChosen(undefined)}
            className="grid content-start justify-items-center rounded-md focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span className="text-label font-medium">
              <span
                aria-hidden
                data-bar=""
                className={cn('mr-1.5 inline-block size-mark bg-current', look)}
              />
              {name}
            </span>
            <RingNumbers share={share} league={league} unit={unit} />
          </li>
        ))}
      </ul>
    </div>
  )
}
