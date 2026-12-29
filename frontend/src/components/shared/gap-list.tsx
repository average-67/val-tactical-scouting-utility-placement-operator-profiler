import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { LeagueLine, LineName } from './bars'
import { Row, Rows } from './row'

export type GapItem = {
  key: string
  label: ReactNode
  icon?: ReactNode
  value: number
  /** null: nothing to compare with, so no line and no bar. */
  league: number | null
  /** The value in words, the league's beside it, and the games under both. */
  text: string
  leagueText?: string
  games: string
  tip: string
  small?: boolean
}

const LEAST = 0.1 // half a track is at least 10% of the league, so a tiny gap never looks big

/** Half-track widths in %, one scale for the list: gaps in % of the league, or as they are when the league is 0. */
export function gapWidths(items: Pick<GapItem, 'value' | 'league'>[], least = LEAST) {
  const part = items.every((x) => x.league !== 0)
  const gaps = items.map(({ value, league }) =>
    league === null ? 0 : Math.abs(value - league) / (part ? Math.abs(league) : 1),
  )
  const full = Math.max(least, ...gaps)
  return gaps.map((g) => (50 * g) / full)
}

type GapBarProps = { width: number; more: boolean; small?: boolean; line?: boolean; name?: string }

export const GapBar = ({ width, more, small, line = true, name }: GapBarProps) => (
  <span aria-hidden className="relative block h-bar rounded-full bg-track">
    <span
      className={cn(
        'bar-fill absolute inset-y-0 bg-bar',
        more ? 'left-1/2 rounded-r-full' : 'right-1/2 rounded-l-full',
        small && 'opacity-few',
      )}
      style={{ width: `${width}%` }}
    />
    {line && <LeagueLine at={50}>{name && <LineName at={50}>{name}</LineName>}</LeagueLine>}
  </span>
)

type GapListProps = {
  items: GapItem[]
  /** What the line in the middle is. */
  name?: string
  /** The smallest gap that may fill half the track, in the measure's own unit when the league is 0. */
  least?: number
  label?: string
  stacked?: boolean
}

/** Measures that are not a share of games: the line in the middle is the league, the bar goes right for more and left for less. */
export function GapList({ items, name = 'league', least, label, stacked }: GapListProps) {
  const widths = gapWidths(items, least)
  const named = items.find((it) => it.league !== null)?.key
  return (
    <Rows label={label} stacked={stacked} named={!!named}>
      {items.map((it, i) => (
        <Row
          key={it.key}
          label={<span className="line-clamp-3">{it.label}</span>}
          icon={it.icon}
          value={
            <span className={cn('block', it.small && 'text-muted-foreground')}>
              {it.text}
              {it.leagueText && <span className="xn"> league {it.leagueText}</span>}
              <span className="block text-caption text-muted-foreground">{it.games}</span>
            </span>
          }
          tip={it.tip}
          stacked={stacked}
          named={it.key === named}
        >
          <GapBar
            width={widths[i]}
            more={it.league !== null && it.value >= it.league}
            small={it.small}
            line={it.league !== null}
            name={it.key === named ? name : undefined}
          />
        </Row>
      ))}
    </Rows>
  )
}
