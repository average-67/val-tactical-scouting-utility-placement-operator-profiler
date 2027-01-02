import { ChevronRight } from 'lucide-react'
import type { HistorySeries } from '@/api/generated'
import { DateText } from '@/components/shared/layout/date-text'
import { GoLink } from '@/components/shared/layout/go'
import { TeamBadge } from '@/components/teams/team-badge'
import { ReplayMark } from './replay-mark'
import { useLinks } from '@/hooks/address/use-links'
import { useTeamList } from '@/hooks/data/use-teams'
import { tipOn } from '@/lib/app/tips/tips'
import type { Go } from '@/lib/nav/go'
import { dateTip } from '@/lib/text/history-text'
import { cn } from '@/lib/utils'

const RESULT = {
  won: { word: 'won', look: 'text-positive', tint: 'from-positive/12' },
  lost: { word: 'lost', look: 'text-negative', tint: 'from-negative/12' },
  level: { word: 'level', look: '', tint: '' },
}

const resultOf = ({ won }: HistorySeries) =>
  won === null ? RESULT.level : won ? RESULT.won : RESULT.lost

const LOOK =
  'relative grid h-full w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-md bg-raised bg-linear-to-l to-transparent to-60% p-2 text-left @3xs:gap-3 @3xs:px-2.5'

type MatchRowProps = {
  s: HistorySeries
  go?: Go
  onPick?: () => void
  on?: boolean
  news?: string
}

export function MatchRow({ s, go, onPick, on, news }: MatchRowProps) {
  const { name, options } = useTeamList()
  const links = useLinks()
  const rival = options.find((o) => o.slug === s.opponent)
  const { word, look, tint } = resultOf(s)
  const score = `${s.score.count}:${s.score.total - s.score.count}`
  const said = [name(s.opponent), `${word} ${score}`, dateTip(s.date), news, s.event]
  const open = (
    <GoLink
      go={go}
      whole
      label={said.filter(Boolean).join(', ')}
      className="flex items-center gap-1"
    >
      <span className={cn('font-label text-section font-bold tabular-nums', look)}>
        {score}
        <span className="sr-only">, {word}</span>
      </span>
      {go && <ChevronRight aria-hidden className="size-4 text-muted-foreground" />}
    </GoLink>
  )
  const inner = (
    <>
      <TeamBadge
        slug={s.opponent}
        tag={rival?.tag ?? s.opponent.slice(0, 3)}
        className="size-7 @3xs:size-8"
      />
      <span className="min-w-0">
        <span
          className={cn(
            'block leading-5 font-semibold text-pretty',
            go && 'group-hover/match:text-(--accent-text)',
          )}
        >
          <GoLink
            go={go && rival && links.team(s.opponent)}
            className="z-2 inline-block before:absolute before:top-0 before:right-full before:h-12 before:w-10"
          >
            {name(s.opponent)}
          </GoLink>
        </span>
        <span className="@container flex items-center gap-1.5 text-caption text-muted-foreground">
          <DateText date={s.date} news={news} />
          {s.games.some((g) => g.detail) && <ReplayMark labelled />}
        </span>
      </span>
      {news ? <span {...tipOn(news)}>{open}</span> : open}
    </>
  )
  return onPick ? (
    <button
      type="button"
      aria-pressed={!!on}
      onClick={onPick}
      className={cn(LOOK, tint, 'press lift')}
    >
      {inner}
    </button>
  ) : (
    <div
      className={cn(
        LOOK,
        tint,
        go && 'group/match lift border border-transparent hover:border-(--line-strong)',
      )}
    >
      {inner}
    </div>
  )
}
