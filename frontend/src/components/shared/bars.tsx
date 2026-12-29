import type { ComponentProps, ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { isSmall, live, pct } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import type { Go } from '@/lib/nav/go'
import { HoldsUp, type TestedCall } from './holds-up'
import { Legend } from './legend'
import { Row, Rows } from './row'
import { Share } from './share'

export const LineName = ({ at, children }: { at: number; children: ReactNode }) => (
  <span
    className="absolute bottom-full pb-0.5 text-caption leading-none whitespace-nowrap text-muted-foreground"
    style={{ translate: `-${Math.min(100, at)}%` }}
  >
    {children}
  </span>
)

type LeagueLineProps = { at: number; look?: string } & Omit<ComponentProps<'span'>, 'className'>

export const LeagueLine = ({ at, look = 'bg-foreground', ...props }: LeagueLineProps) => (
  <span {...props} className={cn('absolute -inset-y-1 w-line', look)} style={{ left: `${at}%` }} />
)

export type League = ShareValue | number | null

const placeOf = (league?: League) =>
  typeof league === 'number' ? league : live(league) ? pct(league) : undefined

type LineAt = { at: number; look: string }

type ShareBarProps = {
  share: ShareValue
  league?: League
  lines?: LineAt[]
  fill?: string
  sm?: boolean
  name?: string
  className?: string
}

export function ShareBar({
  share,
  league,
  lines = [],
  fill = 'bg-bar',
  sm,
  name,
  className,
}: ShareBarProps) {
  const at = placeOf(league)
  return (
    <span
      aria-hidden
      className={cn('relative block rounded-full bg-track', sm ? 'h-bar-sm' : 'h-bar', className)}
    >
      {live(share) && (
        <span
          className={cn(
            'bar-fill absolute inset-y-0 left-0 rounded-full',
            fill,
            isSmall(share) && 'opacity-few',
          )}
          style={{ width: `${pct(share)}%` }}
        />
      )}
      {at !== undefined && (
        <LeagueLine at={at}>{name && <LineName at={at}>{name}</LineName>}</LeagueLine>
      )}
      {lines.map((line) => (
        <LeagueLine key={line.look} {...line} />
      ))}
    </span>
  )
}

/** How a number stands in its column: ten dashes, all of them lit for the most. */
export const Dashes = ({ part, fill = 'bg-tone' }: { part: number; fill?: string }) => (
  <span
    aria-hidden
    className="mt-1.5 block h-bar-sm w-14 bg-foreground/12 [mask:repeating-linear-gradient(to_right,#000_0_4px,transparent_4px_5.78px)]"
  >
    <span className={cn('bar-fill block h-full', fill)} style={{ width: `${100 * part}%` }} />
  </span>
)

export type BarItem = {
  key: string
  label: ReactNode
  icon?: ReactNode
  share?: ShareValue
  rate?: ShareValue
  ref?: League
  lines?: LineAt[]
  /** First line of the tooltip when the label is not plain text, then one line on what is counted. */
  name?: string
  hint?: string
  unit?: string
  test?: { row?: TestedCall; unit?: string }
  note?: ReactNode
  more?: ReactNode
  /** Replaces the share on the right, for a share of something nobody counts by hand. */
  text?: ReactNode
  fill?: string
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
  nameLine?: boolean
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
  nameLine = true,
  unit = 'rounds',
  wide,
  stacked,
  label,
}: BarListProps) {
  const named = nameLine ? items.find((it) => placeOf(it.ref) !== undefined)?.key : undefined
  return (
    <Rows
      label={label}
      stacked={stacked}
      named={!!named}
      labelWidth={wide ? WIDE_LABEL : undefined}
    >
      {items.map((it) => {
        const share = (it.share ?? it.rate) as ShareValue
        const counted = it.unit ?? unit
        return (
          <Row
            key={it.key}
            label={
              <>
                {onPick && <span className="sr-only">Filter by </span>}
                <span className="line-clamp-3">{it.label}</span>
              </>
            }
            badge={it.test?.row && <HoldsUp {...it.test} />}
            link={it.link}
            icon={it.icon}
            note={it.note}
            more={it.more}
            value={it.text ?? <Share share={share} unit={counted} percent compact={!stacked} />}
            tip={tip(
              it.name ?? (typeof it.label === 'string' ? it.label : it.key),
              gamesLine(share, counted),
              againstLine(share, it.ref, refName, counted),
              it.hint,
            )}
            stacked={stacked}
            named={it.key === named}
            on={hl === it.key}
            pressed={pinned === it.key}
            chosen={chosen === it.key}
            onHover={onHover && ((on) => onHover(on ? it.key : undefined))}
            onPick={onPick && (() => onPick(it.key))}
          >
            <ShareBar
              share={share}
              league={it.ref}
              lines={it.lines}
              fill={it.fill}
              name={it.key === named ? refName : undefined}
            />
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
  link?: Go
}

type PairProps = { a: ShareValue; b: ShareValue; unit?: string }

const PairLines = ({ a, b }: PairProps) => (
  <span className="grid gap-1">
    <ShareBar share={a} fill="bg-chart-1" />
    <ShareBar share={b} fill="bg-chart-2" />
  </span>
)

const PairValues = ({ a, b, unit = 'rounds' }: PairProps) =>
  [a, b].map((s, i) => <Share key={i} share={s} unit={unit} percent compact className="block" />)

export const Pair = (props: PairProps) => (
  <span className="grid grid-cols-[minmax(0,1fr)_8.5rem] items-center gap-x-3 text-right">
    <PairLines {...props} />
    <span>
      <PairValues {...props} />
    </span>
  </span>
)

type PairBarsProps = {
  items: PairItem[]
  names: [string, string]
  unit?: string
  hl?: string
  onHover?: (k?: string) => void
  onPick?: (k: string) => void
  wide?: boolean
  stacked?: boolean
  label?: string
}

export function PairBars({
  items,
  names,
  unit = 'rounds',
  hl,
  onHover,
  onPick,
  wide,
  stacked,
  label,
}: PairBarsProps) {
  const few = items.some((it) => [it.a, it.b].some((s) => live(s) && isSmall(s)))
  return (
    <>
      <Legend
        items={[
          { name: names[0], look: 'bg-chart-1' },
          { name: names[1], look: 'bg-chart-2' },
        ]}
        few={few && unit}
      />
      <Rows label={label} stacked={stacked} labelWidth={wide ? WIDE_LABEL : undefined}>
        {items.map((it) => (
          <Row
            key={it.key}
            label={<span className="line-clamp-3">{it.label}</span>}
            link={it.link}
            icon={it.icon}
            note={it.note}
            value={<PairValues a={it.a} b={it.b} unit={unit} />}
            tip={tip(
              it.name ?? (typeof it.label === 'string' ? it.label : it.key),
              `${names[0]}: ${gamesLine(it.a, it.unit ?? unit)}`,
              `${names[1]}: ${gamesLine(it.b, it.unit ?? unit)}`,
              it.hint,
            )}
            stacked={stacked}
            on={hl === undefined ? undefined : hl === it.key}
            onHover={onHover && ((on) => onHover(on ? it.key : undefined))}
            onPick={onPick && (() => onPick(it.key))}
          >
            <PairLines a={it.a} b={it.b} />
          </Row>
        ))}
      </Rows>
    </>
  )
}
