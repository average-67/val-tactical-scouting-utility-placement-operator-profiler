import type { ComponentProps, ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { isSmall, live, pct } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { HoldsUp, type TestedCall } from './holds-up'
import { Share } from './share'

export const LineName = ({ at, children }: { at: number; children: ReactNode }) => (
  <span
    className="absolute bottom-full pb-0.5 text-caption leading-none whitespace-nowrap text-muted-foreground"
    style={{ translate: `-${Math.min(100, at)}%` }}
  >
    {children}
  </span>
)

export const LeagueLine = ({ at, ...props }: { at: number } & ComponentProps<'span'>) => (
  <span {...props} className="absolute -inset-y-1 w-0.5 bg-foreground" style={{ left: `${at}%` }} />
)

type TrackProps = {
  share: ShareValue
  /** the league, 0 to 100 */
  line?: number
  /** the name over that line */
  name?: ReactNode
  fill?: string
  /** 0 to 100, when the bar is not the share itself */
  width?: number
  className?: string
}

/** The one bar of a share: from zero, the league as a line, faded under 8. */
export const Track = ({ share, line, name, fill = 'bg-bar', width, className }: TrackProps) => (
  <span aria-hidden className={cn('relative block h-2 rounded-full bg-track', className)}>
    {live(share) && (
      <span
        className={cn(
          'bar-fill absolute inset-y-0 left-0 rounded-[inherit]',
          fill,
          isSmall(share) && 'opacity-50',
        )}
        style={{ width: `${width ?? pct(share)}%` }}
      />
    )}
    {line !== undefined && (
      <LeagueLine at={line}>{name && <LineName at={line}>{name}</LineName>}</LeagueLine>
    )}
  </span>
)

/** How a number stands in its column: ten dashes, all of them lit for the most. */
export const Dashes = ({ part, fill = 'bg-tone' }: { part: number; fill?: string }) => (
  <span
    aria-hidden
    className="mt-1.5 block h-1 w-14 bg-foreground/12 [mask:repeating-linear-gradient(to_right,#000_0_4px,transparent_4px_5.78px)]"
  >
    <span className={cn('bar-fill block h-full', fill)} style={{ width: `${100 * part}%` }} />
  </span>
)

type BarItem = {
  key: string
  label: ReactNode
  icon?: ReactNode
  share?: ShareValue
  rate?: ShareValue
  ref?: ShareValue | number
  /** First line of the tooltip when the label is not plain text, then one line on what is counted. */
  name?: string
  hint?: string
  unit?: string
  test?: { row?: TestedCall; unit?: string }
  note?: ReactNode
  /** Replaces the share on the right, for a share of something nobody counts by hand. */
  text?: ReactNode
}

type BarListProps = {
  items: BarItem[]
  hl?: string
  onHover?: (k?: string) => void
  onPick?: (k: string) => void
  refName?: string
  unit?: string
  wide?: boolean
}

export function BarList({
  items,
  hl,
  onHover,
  onPick,
  refName = 'league',
  unit = 'rounds',
  wide,
}: BarListProps) {
  const lineOf = (it: BarItem) =>
    typeof it.ref === 'number'
      ? it.ref
      : it.ref && live(it.ref)
        ? (100 * it.ref.count) / it.ref.total
        : undefined
  const named = items.find((it) => lineOf(it) !== undefined)?.key
  return (
    <ul
      className={cn(
        'grid gap-1',
        items.length > 3 && 'only:h-full only:content-between',
        named && 'pt-3',
      )}
    >
      {items.map((it) => {
        const r = (it.share ?? it.rate) as ShareValue
        const tick = lineOf(it)
        const counted = it.unit ?? unit
        const title = it.name ?? (typeof it.label === 'string' ? it.label : it.key)
        const text = tip(
          title,
          gamesLine(r, counted),
          againstLine(r, it.ref, refName === 'league' ? 'the league' : refName, counted),
          it.hint,
        )
        const row = cn(
          'row-live grid w-full grid-cols-[minmax(0,var(--label,10rem))_1fr_8.5rem] items-center gap-3 rounded-sm px-1.5 py-1 text-left @max-md:grid-cols-[1fr_7.75rem] @max-md:gap-x-2 @max-md:gap-y-0.5 @max-md:*:first:col-span-2',
          wide && '@2xl:grid-cols-[minmax(0,18rem)_1fr_8.5rem]',
          it.key === named && '@max-md:gap-y-3.5',
          hl === it.key && 'bg-accent-tint',
        )
        const inner = (
          <>
            <span className="min-w-0">
              <span className="flex min-w-0 items-center gap-2">
                {onPick && <span className="sr-only">Filter by </span>}
                {it.icon}
                <span className="line-clamp-3">{it.label}</span>
                <HoldsUp {...it.test} />
              </span>
              {it.note}
            </span>
            <Track share={r} line={tick} name={it.key === named && refName} />
            {it.text ? (
              <span className="text-right whitespace-nowrap">{it.text}</span>
            ) : (
              <Share share={r} unit={counted} percent compact className="text-right" />
            )}
          </>
        )
        return (
          <li
            key={it.key}
            data-tip={onPick ? undefined : text}
            onMouseEnter={() => onHover?.(it.key)}
            onMouseLeave={() => onHover?.(undefined)}
            className={onPick ? undefined : row}
          >
            {onPick ? (
              <button
                type="button"
                data-tip={text}
                aria-pressed={hl === it.key}
                onClick={() => onPick(it.key)}
                className={cn(
                  row,
                  'cursor-pointer hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring',
                )}
              >
                {inner}
              </button>
            ) : (
              inner
            )}
          </li>
        )
      })}
    </ul>
  )
}

type PairItem = { key: string; label: ReactNode; icon?: ReactNode; a: ShareValue; b: ShareValue }

type PairBarsProps = {
  items: PairItem[]
  names: [string, string]
  unit?: string
  hl?: string
  onHover?: (k?: string) => void
}

export function PairBars({ items, names, unit = 'rounds', hl, onHover }: PairBarsProps) {
  const faded = items.some((it) => [it.a, it.b].some((s) => live(s) && isSmall(s)))
  return (
    <div className="flex flex-col only:h-full">
      <p className="mb-3 flex flex-wrap items-center gap-4 text-label text-muted-foreground">
        <span>
          <span aria-hidden className="mr-1 inline-block size-2.5 bg-chart-1" />
          {names[0]}
        </span>
        <span>
          <span aria-hidden className="mr-1 inline-block size-2.5 bg-chart-2" />
          {names[1]}
        </span>
        {faded && <span className="text-faint">faded: fewer than 8</span>}
      </p>
      <ul className="grid grow content-between gap-2">
        {items.map((it) => (
          <li
            key={it.key}
            data-tip={tip(
              typeof it.label === 'string' ? it.label : it.key,
              `${names[0]}: ${gamesLine(it.a, unit)}`,
              `${names[1]}: ${gamesLine(it.b, unit)}`,
            )}
            onMouseEnter={() => onHover?.(it.key)}
            onMouseLeave={() => onHover?.(undefined)}
            className={cn(
              'row-live grid grid-cols-[minmax(0,10rem)_1fr_8.5rem] items-center gap-3 rounded-sm px-1.5 @max-md:grid-cols-[1fr_7.75rem] @max-md:gap-x-2 @max-md:gap-y-0.5 @max-md:*:first:col-span-2',
              hl === it.key && 'bg-secondary',
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              {it.icon}
              <span className="line-clamp-3">{it.label}</span>
            </span>
            <span className="space-y-1">
              <Track share={it.a} fill="bg-chart-1" />
              <Track share={it.b} fill="bg-chart-2" />
            </span>
            <span className="space-y-0.5 text-right">
              <Share share={it.a} unit={unit} percent compact className="block" />
              <Share share={it.b} unit={unit} percent compact className="block" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
