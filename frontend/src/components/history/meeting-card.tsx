import { ChevronRight } from 'lucide-react'
import type { HistorySeries } from '@/api/generated'
import type { MatchGame } from '@/components/match/part'
import { DateText } from '@/components/shared/layout/date-text'
import { GoLink } from '@/components/shared/layout/go'
import { useTeamList } from '@/hooks/data/use-teams'
import { tipOn } from '@/lib/app/tips/tips'
import { APP } from '@/lib/game/app'
import type { Go } from '@/lib/nav/go'
import type { TipCard } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import { dateTip } from '@/lib/text/history-text'
import { cn } from '@/lib/utils'
import { ReplayMark } from './replay-mark'
import { gameCard, meetingArt } from './meeting-parts'

export type GameCard = (game: MatchGame, names: Record<'team' | 'opponent', string>) => TipCard

const RESULT = {
  won: { word: 'Won', letter: 'W', look: 'text-positive' },
  lost: { word: 'Lost', letter: 'L', look: 'text-negative' },
  level: { word: 'Level', letter: '?', look: '' },
}

const resultOf = (won: boolean | null) =>
  won === null ? RESULT.level : won ? RESULT.won : RESULT.lost

type MeetingCardProps = { s: HistorySeries; go?: Go; team: string }

export function MeetingCard({ s, go, team }: MeetingCardProps) {
  const { name } = useTeamList()
  const names = { team: name(team), opponent: name(s.opponent) }
  const art = meetingArt(s)
  const { word, look } = resultOf(s.won)
  const score = `${s.score.count}:${s.score.total - s.score.count}`
  return (
    <article className="group/match lift relative isolate h-full overflow-hidden rounded-md border border-transparent bg-raised p-3 hover:border-(--line-strong)">
      {art && (
        <span
          aria-hidden
          className="absolute inset-y-0 right-0 -z-10 w-3/5 [mask-image:linear-gradient(to_right,transparent,black)] opacity-60"
        >
          {art}
        </span>
      )}
      <p className="flex items-center gap-2 text-label text-muted-foreground">
        <DateText date={s.date} />
        {s.games.some((g) => g.detail) && <ReplayMark labelled />}
      </p>
      <GoLink go={go} whole className="mt-1 flex w-fit items-center gap-2">
        <span className={cn('font-label text-kpi font-bold tabular-nums', look)}>{score}</span>
        <span className="text-label font-medium">{word}</span>
        <span className="sr-only">{`, ${dateTip(s.date)}, ${s.event}`}</span>
        {go && <ChevronRight aria-hidden className="size-4 text-muted-foreground" />}
      </GoLink>
      <ul aria-label={capitalise(APP.unit)} className="mt-3 flex gap-1">
        {s.games.map((game) => {
          const card = gameCard(game, names)
          const result = resultOf(game.won)
          return (
            <li
              key={card.title}
              {...tipOn(card)}
              tabIndex={0}
              className={cn(
                'relative z-2 grid h-7 w-9 place-items-center rounded-sm bg-card font-label text-caption font-bold focus-visible:outline-2 focus-visible:outline-ring',
                result.look,
              )}
            >
              {result.letter}
            </li>
          )
        })}
      </ul>
    </article>
  )
}
