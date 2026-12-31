import { Fragment } from 'react'
import { VetoWho } from '@/api/generated'
import { ReplayMark } from '@/components/history/replay-mark'
import { type Face, facing } from '@/components/shared/pictures/faces'
import { MapImage } from '@/components/shared/pictures/map-image'
import { MapName } from '@/components/shared/layout/names'
import type { PickTile } from '@/components/shared/cards/pick-tiles'
import { useTeamList } from '@/hooks/data/use-teams'
import { useTheirMatch } from '@/hooks/data/use-their-match'
import { splash } from '@/lib/game/head-art'
import { live, numberOf, sumShares } from '@/lib/stats/shapes'
import { pairCard } from '@/lib/stats/tip-cards'
import { mapTitle } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import type { GameLook, MatchGame, MatchPartProps, MatchParts } from './part'
import { PicksAndBans } from './picks-and-bans'
import { Players } from './players'
import { Timeline } from './timeline'

const outcomeOf = (won: boolean | null) =>
  won === null
    ? { word: 'Level', tone: undefined }
    : won
      ? { word: 'Won', tone: 'text-positive' }
      : { word: 'Lost', tone: 'text-negative' }

const scoreOf = ({ score }: MatchGame) => `${score.count}:${score.total - score.count}`

export const tileOf = (m: MatchGame): PickTile => ({
  key: m.map,
  name: mapTitle(m.map),
  image: <MapImage map={m.map} width={96} height={36} />,
  note: `${outcomeOf(m.won).word} ${scoreOf(m)}`,
  mark: m.detail && <ReplayMark />,
})

export const RESULT = {
  mark: 'crosshair',
  choose: 'pin',
  lead: 'The score in maps. The players and the numbers are of the chosen map.',
  sub: 'Counted from the recorded result. This is history, not a forecast.',
} as const

type GameNamesProps = { games: MatchGame[] }

export const GameNames = ({ games }: GameNamesProps) =>
  games.map((m, i) => (
    <Fragment key={m.map}>
      {i > 0 && (i === games.length - 1 ? ' and ' : ', ')}
      <MapName map={m.map} />
    </Fragment>
  ))

const bestOf = (of: string, m?: MatchGame): Face[] => {
  const best = m?.players[0]
  return best?.agent
    ? [{ player: best.name, of, agent: best.agent, number: unitCount(best.kills, 'kills') }]
    : []
}

type GameLookProps = Omit<MatchPartProps, 'game'> & { game?: MatchGame }

export function useGameLook({ s, game, team }: GameLookProps): GameLook {
  const { name } = useTeamList()
  const theirs = useTheirMatch(s, team)
  if (!game) return {}
  const opened = sumShares(
    game.duels.map((d) => ({ count: d.first_kills, total: d.first_kills + d.first_deaths })),
  )
  const picker = game.picked_by === VetoWho.team ? team : s.opponent
  return {
    ...facing([
      ...bestOf(team, game),
      ...bestOf(
        s.opponent,
        theirs.s?.games.find((m) => m.map === game.map),
      ),
    ]),
    ground: splash(game.map),
    stats: [
      {
        label: `On ${mapTitle(game.map)}`,
        value: <span className={outcomeOf(game.won).tone}>{scoreOf(game)}</span>,
        sample:
          game.picked_by &&
          (game.picked_by === VetoWho.both ? 'decider' : `picked by ${name(picker)}`),
      },
      ...(live(opened)
        ? [
            {
              label: 'First kills',
              ...numberOf(opened, 'rounds'),
              tip: pairCard(
                'First kills of a round',
                [
                  { name: name(team), share: opened },
                  {
                    name: name(s.opponent),
                    share: { count: opened.total - opened.count, total: opened.total },
                  },
                ],
                { unit: 'rounds', sub: `On ${mapTitle(game.map)}` },
              ),
            },
          ]
        : []),
    ],
  }
}

export const PARTS: MatchParts = {
  draft: {
    span: 12,
    mark: 'ban',
    lead: 'Bans, picks and the decider, in order. The badge is the team that took the step.',
    sub: 'Counted from the recorded veto.',
    Body: PicksAndBans,
  },
  players: {
    span: 12,
    mark: 'skull',
    lead: 'Kills, deaths and assists on the chosen map, most kills first.',
    sub: 'Counted from the recorded rounds. Point at a player for the damage.',
    ofGame: true,
    Body: Players,
  },
  timeline: {
    span: 12,
    mark: 'clock',
    lead: 'One column for each round. Press a round, then press a mark on the time bar or a player.',
    sub: 'A place every 4 seconds, on a coarse grid. A picture stands where an ability was used from; a shape shows its reach along the look, dashed where the landing place is a guess. It stays 6 seconds: the data has no end of an ability. The chances are a record, not a forecast.',
    ofGame: true,
    Body: Timeline,
  },
}
