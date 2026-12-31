import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { isFaded, isSmall, live, pct } from '@/lib/stats/shapes'
import type { TipRow } from '@/lib/stats/tip'
import { cardTitle, shareCard, shareRow } from '@/lib/stats/tip-cards'
import { tipOn } from '@/lib/app/tips'
import { LeagueBeside } from '@/components/shared/league'
import { cn } from '@/lib/utils'
import type { Go } from '@/lib/nav/go'
import { HoldsUp, type TestedCall } from './holds-up'
import { Legend } from './legend'
import { LeagueLine } from './marks'
import { Row, Rows } from './row'
import { Share } from './share'

export type League = ShareValue | number | null

const placeOf = (league?: League) =>
  typeof league === 'number' ? league : live(league) ? pct(league) : undefined

type LineAt = { at: number; look: string }

type ShareBarProps = {
  share: ShareValue
  won?: ShareValue
  league?: League
  lines?: LineAt[]
  fill?: string
  sm?: boolean
  className?: string
}

export function ShareBar({
  won,
  share,
  league,
  lines = [],
  fill = 'bg-bar',
  sm,
  className,
}: ShareBarProps) {
  const at = placeOf(league)
  return (
    <span
      aria-hidden
      data-bar=""
      className={cn('relative block rounded-full bg-track', sm ? 'h-bar-sm' : 'h-bar', className)}
    >
      {live(share) && (
        <span
          className={cn(
            'bar-fill absolute inset-y-0 left-0 overflow-hidden rounded-full',
            fill,
            isFaded(share) && 'opacity-few',
          )}
          style={{ width: `${pct(share)}%` }}
        >
          {live(won) && !isSmall(won) && (
            <>
              <span className="absolute inset-0 bg-black/55" />
              <span
                className={cn('absolute inset-y-0 left-0 rounded-full', fill)}
                style={{ width: `${pct(won)}%` }}
              />
            </>
          )}
        </span>
      )}
      {at !== undefined && <LeagueLine at={at} />}
      {lines.map((line) => (
        <LeagueLine key={line.look} {...line} />
      ))}
    </span>
  )
}

type DashesProps = { part: number; look?: string }

/** How a number stands in its column: ten dashes, all of them lit for the most. */
export const Dashes = ({ part, look = 'bg-bar' }: DashesProps) => (
  <span
    aria-hidden
    className="mt-1.5 block h-bar-sm w-14 bg-foreground/12 [mask:repeating-linear-gradient(to_right,#000_0_4px,transparent_4px_5.78px)]"
  >
    <span className={cn('bar-fill block h-full', look)} style={{ width: `${100 * part}%` }} />
  </span>
)

export type BarItem = {
  key: string
  label: ReactNode
  icon?: ReactNode
  share?: ShareValue
  rate?: ShareValue
  won?: ShareValue
  ref?: League
  lines?: LineAt[]
  /** First line of the tooltip when the label is not plain text, then one line on what is counted. */
  name?: string
  hint?: string
  unit?: string
  rows?: TipRow[]
  test?: { row?: TestedCall; unit?: string }
  note?: ReactNode
  more?: ReactNode
  /** Replaces the share on the right, for a share of something nobody counts by hand. */
  text?: ReactNode
  fill?: string
  group?: string
  link?: Go
}

type BarListProps = {
  items: BarItem[]
  hl?: string
  pinned?: string
  chosen?: string
  onHover?: (k?: string) => void
  onPick?: (k: string) => void
  refName?: string
  unit?: string
  wide?: boolean
  stacked?: boolean
  label?: string
}

const WIDE_LABEL = '18rem'

export function BarList({
  items,
  hl,
  pinned = hl,
  chosen,
  onHover,
  onPick,
  refName = 'league',
  unit = 'rounds',
  wide,
  stacked,
  label,
}: BarListProps) {
  return (
    <Rows label={label} labelWidth={wide ? WIDE_LABEL : undefined}>
      {items.map((it, i) => {
        const share = (it.share ?? it.rate) as ShareValue
        const counted = it.unit ?? unit
        return (
          <Row
            key={it.key}
            label={
              <>
                {onPick && <span className="sr-only">Filter by </span>}
                <span className="-my-0.5 line-clamp-3 py-0.5">{it.label}</span>
              </>
            }
            badge={it.test?.row && <HoldsUp {...it.test} />}
            link={it.link}
            icon={it.icon}
            note={it.note}
            more={it.more}
            value={
              it.text ?? (
                <>
                  <Share share={share} unit={counted} percent compact={!stacked} />
                  {refName === 'league' && <LeagueBeside league={it.ref} />}
                </>
              )
            }
            tip={shareCard(cardTitle(it.name, it.label, it.key), share, {
              unit: counted,
              league: it.ref,
              against: refName,
              rows: it.rows,
              hint: it.hint,
            })}
            stacked={stacked}
            on={hl === it.key}
            pressed={pinned === it.key}
            chosen={chosen === it.key}
            split={i > 0 && it.group !== items[i - 1].group}
            onHover={onHover && ((on) => onHover(on ? it.key : undefined))}
            onPick={onPick && (() => onPick(it.key))}
          >
            <ShareBar share={share} won={it.won} league={it.ref} lines={it.lines} fill={it.fill} />
          </Row>
        )
      })}
    </Rows>
  )
}

export type PairItem = {
  key: string
  label: ReactNode
  icon?: ReactNode
  a: ShareValue
  b: ShareValue
  name?: string
  hint?: string
  unit?: string
  note?: ReactNode
  more?: ReactNode
  fill?: string
  link?: Go
}

type PairNames = [string, string]
type PairProps = {
  a: ShareValue
  b: ShareValue
  unit?: string
  names?: PairNames
  fill?: string
}

const fillsOf = (own?: string): [string, string] =>
  own ? [own, 'bg-chart-5'] : ['bg-chart-1', 'bg-chart-2']

const PairLines = ({ a, b, unit, names, fill }: PairProps) => (
  <span className="-my-0.5 grid">
    {[a, b].map((share, i) => (
      <span
        key={i}
        {...tipOn(names && { ...shareCard(names[i]!, share, { unit }), value: undefined })}
        className="py-0.5"
      >
        <ShareBar share={share} fill={fillsOf(fill)[i]} />
      </span>
    ))}
  </span>
)

const PairValues = ({ a, b, unit = 'rounds' }: PairProps) =>
  [a, b].map((s, i) => <Share key={i} share={s} unit={unit} percent compact className="block" />)

export const Pair = (props: PairProps) => (
  <span className="grid grid-cols-[minmax(0,1fr)_9.5rem] items-center gap-x-3 text-right">
    <PairLines {...props} />
    <span>
      <PairValues {...props} />
    </span>
  </span>
)

type PairBarsProps = {
  items: PairItem[]
  names: PairNames
  unit?: string
  hl?: string
  chosen?: string
  onHover?: (k?: string) => void
  onPick?: (k: string) => void
  label?: string
}

export function PairBars({
  items,
  names,
  unit = 'rounds',
  hl,
  chosen,
  onHover,
  onPick,
  label,
}: PairBarsProps) {
  const few = items.some((it) => [it.a, it.b].some(isFaded))
  const own = [...new Set(items.flatMap((it) => it.fill ?? []))]
  const [first, second] = fillsOf(own[0])
  return (
    <div className="flex h-full flex-col [&>.fill]:grow [&>.fill>ul]:h-full [&>.fill>ul]:content-between">
      <Legend
        items={[
          { name: names[0], look: own.length > 0 ? own : first },
          { name: names[1], look: second },
        ]}
        few={few && unit}
      />
      <Rows label={label}>
        {items.map((it) => {
          const pair = { a: it.a, b: it.b, unit: it.unit ?? unit }
          return (
            <Row
              key={it.key}
              label={<span className="-my-0.5 line-clamp-3 py-0.5">{it.label}</span>}
              link={it.link}
              icon={it.icon}
              note={it.note}
              more={it.more}
              chosen={chosen === it.key}
              value={<PairValues {...pair} />}
              tip={{
                title: cardTitle(it.name, it.label, it.key),
                foot: it.hint ? [it.hint] : undefined,
                parts: [it.a, it.b].map((share, i) => shareRow(names[i]!, share, pair)),
              }}
              on={hl === undefined ? undefined : hl === it.key}
              onHover={onHover && ((on) => onHover(on ? it.key : undefined))}
              onPick={onPick && (() => onPick(it.key))}
            >
              <PairLines {...pair} names={names} fill={it.fill} />
            </Row>
          )
        })}
      </Rows>
    </div>
  )
}
