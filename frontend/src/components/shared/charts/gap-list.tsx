import type { TipData } from '@/lib/stats/tip'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { LeagueLine } from '@/components/shared/pictures/marks'
import type { Go } from '@/lib/nav/go'
import { Against, Row, Rows } from '@/components/shared/layout/row'

export type GapItem = {
  key: string
  label: ReactNode
  icon?: ReactNode
  badge?: ReactNode
  note?: ReactNode
  value: number
  league: number | null
  text: string
  leagueText?: string
  games: string
  tip: TipData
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

type GapBarProps = { width: number; more: boolean; small?: boolean }

export const GapBar = ({ width, more, small }: GapBarProps) => (
  <span aria-hidden data-bar="" className="bar-track block h-bar">
    <span
      className={cn(
        'absolute inset-0 rounded-[inherit] bg-bar transition-[clip-path] duration-(--dur-slow)',
        small && width > 0 && 'opacity-few',
      )}
      style={{ clipPath: more ? `inset(0 ${50 - width}% 0 50%)` : `inset(0 50% 0 ${50 - width}%)` }}
    />
    <LeagueLine at={50} />
  </span>
)

type GapListProps = { items: GapItem[]; least?: number }

export function GapList({ items, least }: GapListProps) {
  const widths = gapWidths(items, least)
  return (
    <Rows>
      {items.map((it, i) => (
        <Row
          key={it.key}
          label={<span className="-my-0.5 line-clamp-3 py-0.5">{it.label}</span>}
          link={it.link}
          icon={it.icon}
          badge={it.badge}
          note={it.note}
          value={
            <Against text={it.text} league={it.leagueText} sample={it.games} few={it.small} big />
          }
          tip={it.tip}
        >
          {it.league !== null && (
            <GapBar width={widths[i]} more={it.value >= it.league} small={it.small} />
          )}
        </Row>
      ))}
    </Rows>
  )
}
