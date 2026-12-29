import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { LeagueLine, LineName } from './bars'
import type { Go } from '@/lib/nav/go'
import { Against, Row, Rows } from './row'

export type GapItem = {
  key: string
  label: ReactNode
  icon?: ReactNode
  value: number
  league: number | null
  text: string
  leagueText?: string
  games: string
  tip: string
  small?: boolean
  link?: Go
}

const LEAST_PART_OF_LEAGUE = 0.1

export function gapWidths(
  items: Pick<GapItem, 'value' | 'league'>[],
  least = LEAST_PART_OF_LEAGUE,
) {
  const part = items.every((x) => x.league !== 0)
  const gaps = items.map(({ value, league }) =>
    league === null ? 0 : Math.abs(value - league) / (part ? Math.abs(league) : 1),
  )
  const full = Math.max(least, ...gaps)
  return gaps.map((g) => (50 * g) / full)
}

type GapBarProps = { width: number; more: boolean; small?: boolean; name?: string }

export const GapBar = ({ width, more, small, name }: GapBarProps) => (
  <span aria-hidden className="relative block h-bar rounded-full bg-track">
    <span
      className={cn(
        'bar-fill absolute inset-y-0 bg-bar',
        more ? 'left-1/2 rounded-r-full' : 'right-1/2 rounded-l-full',
        small && 'opacity-few',
      )}
      style={{ width: `${width}%` }}
    />
    <LeagueLine at={50}>{name && <LineName at={50}>{name}</LineName>}</LeagueLine>
  </span>
)

type GapListProps = {
  items: GapItem[]
  name?: string
  least?: number
  label?: string
  stacked?: boolean
}

export function GapList({ items, name = 'league', least, label, stacked }: GapListProps) {
  const widths = gapWidths(items, least)
  const named = items.find((it) => it.league !== null)?.key
  return (
    <Rows label={label} stacked={stacked} named={!!named}>
      {items.map((it, i) => (
        <Row
          key={it.key}
          label={<span className="line-clamp-3">{it.label}</span>}
          link={it.link}
          icon={it.icon}
          value={<Against text={it.text} league={it.leagueText} sample={it.games} few={it.small} />}
          tip={it.tip}
          stacked={stacked}
          named={it.key === named}
        >
          {it.league !== null && (
            <GapBar
              width={widths[i]}
              more={it.value >= it.league}
              small={it.small}
              name={it.key === named ? name : undefined}
            />
          )}
        </Row>
      ))}
    </Rows>
  )
}
