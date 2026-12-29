import { Note } from '@/components/shared/layout'
import type { MatchPartProps } from './part'
import { RoundStrip } from './round-strip'

export function Timeline({ s, game, team }: MatchPartProps) {
  if (game.rounds.length === 0) return <Note>The rounds of this map are not in the data.</Note>
  return <RoundStrip key={game.map} rounds={game.rounds} team={team} opponent={s.opponent} />
}
