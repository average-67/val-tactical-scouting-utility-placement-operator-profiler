import { Trophy } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import type { Share } from '@/api/generated'
import { isSmall, live, pct, wholePercent } from '@/lib/stats/shapes'
import { withCounts } from './share'

const NUMBER = String.raw`[<+-]?\d+(?:[.,:]\d+)*[%k]?(?: \([^)]*\))?`
const BY_SIDE = String.raw`\d+%\u00a0\w+(?:, \d+%\u00a0\w+)*`
const LEAGUE_NUMBER = new RegExp(String.raw`\b(?:the )?league (${BY_SIDE}|${NUMBER})`, 'i')

type LeagueNumberProps = { children: ReactNode }

export const LeagueNumber = ({ children }: LeagueNumberProps) => (
  <span className="whitespace-nowrap">
    <span data-tip="League">
      <Trophy aria-hidden className="mr-1 inline size-3.5 align-[-2px]" />
      <span className="sr-only">league </span>
    </span>
    {children}
  </span>
)

export const withLeague = (text: ReactNode): ReactNode =>
  typeof text === 'string'
    ? text
        .split(LEAGUE_NUMBER)
        .map((part, i) =>
          i % 2 ? (
            <LeagueNumber key={i}>{withCounts(part)}</LeagueNumber>
          ) : (
            <Fragment key={i}>{withCounts(part)}</Fragment>
          ),
        )
    : text

export const leagueOf = (league?: Share | number | null) => {
  if (typeof league === 'number') return league
  return live(league) && !isSmall(league) ? pct(league) : undefined
}

type LeagueBesideProps = { league?: Share | number | null }

export function LeagueBeside({ league }: LeagueBesideProps) {
  const percent = leagueOf(league)
  if (percent === undefined) return null
  return (
    <span className="xn ml-1 text-[length:calc(11px*var(--fs,1))] tabular-nums [&_svg]:size-2.75">
      {' '}
      {withLeague(`league ${wholePercent(percent)}`)}
    </span>
  )
}
