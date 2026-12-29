import { ChevronRight } from 'lucide-react'
import type { HistorySeries } from '@/api/generated'
import { DateText } from '@/components/shared/date-text'
import { GoLink } from '@/components/shared/go'
import { TeamBadge } from '@/components/teams/team-badge'
import { useLinks } from '@/hooks/use-links'
import { useTeamList } from '@/hooks/use-teams'
import type { Go } from '@/lib/nav/go'
import { dateTip } from '@/lib/text/history-text'
import { cn } from '@/lib/utils'

const RESULT = {
  won: { word: 'won', look: 'text-positive' },
  lost: { word: 'lost', look: 'text-negative' },
  level: { word: 'level', look: '' },
}

const resultOf = ({ won }: HistorySeries) =>
  won === null ? RESULT.level : won ? RESULT.won : RESULT.lost

const LOOK =
  'relative grid h-full w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-md bg-raised p-2 text-left @3xs:gap-3 @3xs:px-2.5'

type MatchRowProps = {
  s: HistorySeries
  /** its page; without one a press picks the match on this page */
  go?: Go
  onPick?: () => void
  on?: boolean
  news?: string
}

/** One match in a list: the other team, the day, and the score in the colour of its result. */
export function MatchRow({ s, go, onPick, on, news }: MatchRowProps) {
  const { name, options } = useTeamList()
  const links = useLinks()
  const rival = options.find((o) => o.slug === s.opponent)
  const { word, look } = resultOf(s)
  const score = `${s.score.count}:${s.score.total - s.score.count}`
  const inner = (
    <>
      <TeamBadge
        slug={s.opponent}
        tag={rival?.tag ?? s.opponent.slice(0, 3)}
        className="size-7 @3xs:size-8"
      />
      <span className="min-w-0">
        <span className="block leading-5 font-semibold text-pretty">
          <GoLink go={go && rival && links.team(s.opponent)} className="z-2">
            {name(s.opponent)}
          </GoLink>
        </span>
        <span className="block text-caption text-muted-foreground">
          <DateText date={s.date} />
          {news && `, ${news}`}
        </span>
      </span>
      <GoLink
        go={go}
        whole
        label={`${name(s.opponent)}, ${word} ${score}, ${dateTip(s.date)}, ${s.event}`}
        className="flex items-center gap-1 no-underline"
      >
        <span className={cn('font-label text-section font-bold tabular-nums', look)}>
          {score}
          <span className="sr-only">, {word}</span>
        </span>
        {go && <ChevronRight aria-hidden className="size-4 text-muted-foreground" />}
      </GoLink>
    </>
  )
  return onPick ? (
    <button type="button" aria-pressed={!!on} onClick={onPick} className={cn(LOOK, 'press')}>
      {inner}
    </button>
  ) : (
    <div className={cn(LOOK, go && 'row-live')}>{inner}</div>
  )
}
