import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { Share } from '@/api/generated'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import type { teamTarget } from '@/lib/nav/nav'
import { isSmall, live, percentOf, percentText, solid } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { Track } from './bars'
import { Glyph } from './glyph'

export type Bar = readonly [label: string, fill: string]
type BarsProps = { bars: readonly Bar[]; values: number[]; most: number }
const NUMBER = '1.25rem' // over the highest bar

/** What each colour of `Bars` counts. */
export const Legend = ({ bars }: Pick<BarsProps, 'bars'>) => (
  <span className="flex flex-wrap justify-end gap-x-3">
    {bars.map(([label, fill]) => (
      <span key={label} className="flex items-center gap-1.5">
        <span aria-hidden className={cn('h-1 w-3', fill)} />
        {label}
      </span>
    ))}
  </span>
)

/** Thin bars side by side, each with its number; `most` is the highest one of the widget. They grow with the tile. */
export const Bars = ({ bars, values, most }: BarsProps) => (
  <span className="flex h-full min-h-36 items-end gap-1 @md:gap-2.5">
    {bars.map(([label, fill], i) => (
      <span key={label} className="flex h-full flex-col items-center justify-end gap-1">
        <span className="text-caption text-muted-foreground tabular-nums">
          {Math.round(values[i])}
        </span>
        <span
          aria-hidden
          className={cn('w-1 rounded-t-xs @md:w-1.5', fill)}
          style={{ height: `calc((100% - ${NUMBER}) * ${values[i] / most})` }}
        />
      </span>
    ))}
  </span>
)

/** One column: its bars, then the picture, the name, and what it was counted from. */
export const COLUMN =
  'grid h-full grid-cols-1 grid-rows-[1fr_auto] justify-items-center gap-2 rounded-md py-1 no-underline! hover:bg-foreground/6 focus-visible:outline-2 focus-visible:outline-ring'
export const UNDER =
  'grid w-full grid-cols-1 justify-items-center gap-1 border-t border-border pt-2.5'

/** "31/48", or "no games" when there are none. */
const counted = (s: Share, unit: string) => (s.total ? `${s.count}/${s.total}` : `no ${unit}`)

const TICKS = 44

type RingProps = { share: Share; label: string; unit: string }

/** The share as a ring of ticks, like the scope of the logo. */
export function Ring({ share, label, unit }: RingProps) {
  const lit = share.total ? Math.round((TICKS * share.count) / share.total) : 0
  return (
    <div
      data-tip={tip(label, gamesLine(share, unit))}
      className="relative grid size-36 shrink-0 place-items-center"
    >
      <svg aria-hidden viewBox="-50 -50 100 100" className="absolute inset-0">
        {Array.from({ length: TICKS }, (_, i) => (
          <rect
            key={i}
            x={-1.6}
            y={-49}
            width={3.2}
            height={9}
            transform={`rotate(${(360 * i) / TICKS})`}
            className={i < lit ? 'fill-positive' : 'fill-foreground/12'}
          />
        ))}
      </svg>
      <span className="grid justify-items-center">
        <span className="text-label text-muted-foreground">{label}</span>
        {solid(share) && (
          <span className="font-label text-[28px] leading-8 font-bold">{percentText(share)}</span>
        )}
        <span className={solid(share) ? 'xn' : 'font-label text-xl leading-7 font-bold'}>
          {counted(share, unit)}
        </span>
      </span>
    </div>
  )
}

export const gap = (points: number) =>
  points === 0 ? 'Even' : `${points > 0 ? '▲' : '▼'} ${Math.abs(points)} pts`

type StatTileProps = {
  mark?: GlyphName
  label: string
  share: Share
  unit: string
  /** drawn as a line on a small bar */
  league?: Share | number
  /** one more fact under the number */
  foot?: ReactNode
  /** one more line of the tooltip */
  note?: string
  /** the page that says more about it */
  to?: ReturnType<typeof teamTarget>
}

/** A number in a tile, one item of a list; with `to` it opens its page. */
export function StatTile({ mark, label, share, unit, league, foot, note, to }: StatTileProps) {
  const line =
    typeof league === 'number' ? league : league && live(league) ? percentOf(league) : undefined
  const inner = (
    <>
      <span className="flex items-start justify-between gap-2 text-label leading-4 text-muted-foreground">
        {label}
        {mark && <Glyph name={mark} className="size-5 shrink-0 text-tone" />}
      </span>
      <span className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-1">
        {!isSmall(share) && (
          <span className="font-label text-xl leading-7 font-bold">{percentText(share)}</span>
        )}
        <span className="xn">{counted(share, unit)}</span>
      </span>
      {line !== undefined && !isSmall(share) && (
        <Track share={share} line={line} className="mt-1.5 mb-0.5 h-1.5" />
      )}
      {line !== undefined && !isSmall(share) && (
        <span className="hidden text-caption text-faint @[11rem]:block">
          <span className="font-medium text-foreground">
            {gap(percentOf(share) - Math.round(line))}
          </span>{' '}
          vs league {Math.round(line)}%
        </span>
      )}
      {foot && <span className="mt-1 text-caption text-muted-foreground">{foot}</span>}
    </>
  )
  const look = 'flex h-full flex-col rounded-lg bg-foreground/4 px-3 py-2.5'
  return (
    <li
      data-tip={tip(
        label,
        gamesLine(share, unit),
        againstLine(share, league, 'the league', unit),
        note,
      )}
      data-tone={mark && TONE[mark]}
      className="@container min-w-0"
    >
      {to ? (
        <Link
          {...to}
          className={cn(
            look,
            'no-underline! transition-[background-color] hover:bg-foreground/8 focus-visible:outline-2 focus-visible:outline-ring',
          )}
        >
          {inner}
        </Link>
      ) : (
        <span className={look}>{inner}</span>
      )}
    </li>
  )
}
