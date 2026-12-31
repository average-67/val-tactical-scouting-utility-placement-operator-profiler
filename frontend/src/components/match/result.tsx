import type { HistorySeries } from '@/api/generated'
import { DateText } from '@/components/shared/layout/date-text'
import { Hero } from '@/components/shared/cards/hero'
import { Block, Note } from '@/components/shared/layout/block'
import { TeamName } from '@/components/shared/layout/names'
import { PickTiles } from '@/components/shared/cards/pick-tiles'
import { useTeamList } from '@/hooks/data/use-teams'
import { APP } from '@/lib/game/app'
import { unitOf } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'
import type { MatchGame } from './part'
import { GameNames, RESULT, tileOf, useGameLook } from './parts'

const ONE = unitOf(1, APP.unit)

const outcomeOf = (won: boolean | null) =>
  won === null
    ? { word: 'drew', tone: undefined }
    : won
      ? { word: 'won', tone: 'text-positive' }
      : { word: 'lost', tone: 'text-negative' }

const eventLine = (s: HistorySeries) =>
  [s.event, s.stage, s.best_of && `best of ${s.best_of}`].filter(Boolean).join(', ')

type ResultProps = { s: HistorySeries; game?: MatchGame; team: string }

export function Result({ s, game, team }: ResultProps) {
  const { name } = useTeamList()
  const look = useGameLook({ s, game, team })
  const { word, tone } = outcomeOf(s.won)
  const { count, total } = s.score
  const winners = [
    { slug: team, games: s.games.filter((g) => g.won) },
    { slug: s.opponent, games: s.games.filter((g) => g.won === false) },
  ].filter(({ games }) => games.length > 0)
  return (
    <Hero
      mark={RESULT.mark}
      title="How did it end?"
      lead={RESULT.lead}
      sub={RESULT.sub}
      name={
        <>
          <TeamName slug={team} />{' '}
          <span className="whitespace-nowrap">
            {word}{' '}
            <span className={tone}>
              {count}:{total - count}
            </span>
          </span>
        </>
      }
      note={
        <>
          against <TeamName slug={s.opponent} />, <DateText date={s.date} />, {eventLine(s)}
        </>
      }
      {...look}
    >
      {winners.map(({ slug, games }) => (
        <span key={slug}>
          {name(slug)} won <GameNames games={games} />.{' '}
        </span>
      ))}
    </Hero>
  )
}

type ChooseGameProps = { s: HistorySeries; game?: MatchGame; onPick: (key: string) => void }

export const ChooseGame = ({ s, game, onPick }: ChooseGameProps) => (
  <Block
    mark={RESULT.choose}
    title={`Choose a ${ONE}`}
    lead={`Press a ${ONE}: the cards below show that one.`}
  >
    <div className="fill grid gap-3">
      <PickTiles
        beside="wide"
        label={capitalise(APP.unit)}
        tiles={s.games.map(tileOf)}
        value={game && tileOf(game).key}
        onPick={onPick}
      />
      {s.games.length < s.score.total && (
        <Note>
          Only {s.games.length}/{s.score.total} {APP.unit} are in the data.
        </Note>
      )}
      {!game && <Note>The chosen {ONE} is not in the data for this match.</Note>}
    </div>
  </Block>
)
