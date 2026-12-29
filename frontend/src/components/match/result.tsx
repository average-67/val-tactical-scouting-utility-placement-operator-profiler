import type { HistorySeries } from '@/api/generated'
import { DateText } from '@/components/shared/date-text'
import { GoLink } from '@/components/shared/go'
import { Block, Note } from '@/components/shared/layout'
import { PickTiles } from '@/components/shared/pick-tiles'
import { Figure } from '@/components/shared/stat'
import { TeamBadge } from '@/components/teams/team-badge'
import { useLinks } from '@/hooks/use-links'
import { useTeamList, useTeamOption } from '@/hooks/use-teams'
import { APP } from '@/lib/game/app'
import { capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import type { MatchGame } from './part'
import { RESULT, tileOf } from './parts'

type TeamSideProps = { slug: string }

function TeamSide({ slug }: TeamSideProps) {
  const team = useTeamOption(slug)
  const links = useLinks()
  return (
    <div className="grid justify-items-center gap-2 text-center">
      <TeamBadge slug={slug} tag={team?.tag ?? slug.slice(0, 3)} className="size-14" />
      <GoLink
        go={team && links.team(slug)}
        className="font-label text-section font-semibold break-words"
      >
        {team?.name ?? slug}
      </GoLink>
    </div>
  )
}

const outcomeOf = (won: boolean | null) =>
  won === null
    ? { word: 'drew', tone: 'text-muted-foreground' }
    : won
      ? { word: 'won', tone: 'text-positive' }
      : { word: 'lost', tone: 'text-negative' }

type ResultProps = {
  s: HistorySeries
  game?: MatchGame
  team: string
  onShow: (key: string) => void
}

export function Result({ s, game, team, onShow }: ResultProps) {
  const { name } = useTeamList()
  const { word, tone } = outcomeOf(s.won)
  const { count, total } = s.score
  const unit = APP.unit
  return (
    <Block mark={RESULT.mark} title="Result" lead={RESULT.lead} sub={RESULT.sub}>
      <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
        <div className="grid grid-cols-[minmax(0,9rem)_auto_minmax(0,9rem)] items-center gap-x-4 max-sm:w-full max-sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <TeamSide slug={team} />
          <Figure value={`${count} : ${total - count}`} className="whitespace-nowrap" />
          <TeamSide slug={s.opponent} />
        </div>
        <div className="grid gap-0.5 max-sm:w-full max-sm:justify-items-center max-sm:text-center">
          <p className={cn('text-section font-semibold', tone)}>
            {name(team)} {word}
          </p>
          <p>
            <DateText date={s.date} />
          </p>
          <p className="text-muted-foreground">{s.event}</p>
        </div>
      </div>
      <div className="mt-4 grid gap-3">
        <PickTiles
          label={capitalise(unit)}
          tiles={s.games.map(tileOf)}
          value={game && tileOf(game).key}
          onPick={onShow}
        />
        {s.games.length < total && (
          <Note>
            Only {s.games.length} of {total} {unit} are in the data.
          </Note>
        )}
        {!game && <Note>The chosen {unit.slice(0, -1)} is not in the data for this match.</Note>}
      </div>
    </Block>
  )
}
