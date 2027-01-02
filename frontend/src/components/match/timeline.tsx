import { FailedNote } from '@/components/errors/failed-note'
import { Note } from '@/components/shared/layout/block'
import { useGame } from '@/hooks/data/use-one-game'
import type { MatchPartProps } from './part'
import { RoundMap } from './round-map'
import { RoundStrip } from './round-strip'

export function Timeline({ s, game, team }: MatchPartProps) {
  const { pending, res, one } = useGame(team, s.key, game.game_number)
  if (game.rounds.length === 0) return <Note>The rounds of this map are not in the data.</Note>
  return (
    <>
      <RoundStrip
        key={game.map}
        rounds={game.rounds}
        buys={one?.rounds}
        team={team}
        opponent={s.opponent}
      >
        {one?.detail
          ? (round, next) => (
              <RoundMap
                s={s}
                game={game}
                team={team}
                number={round}
                buys={one.rounds.find((r) => r.number === round)}
                onNext={next}
              />
            )
          : undefined}
      </RoundStrip>
      {!pending && !one && <FailedNote res={res} />}
    </>
  )
}
