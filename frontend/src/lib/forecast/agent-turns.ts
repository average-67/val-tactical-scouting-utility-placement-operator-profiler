import type {
  HistorySeries,
  LastTime,
  ReplayAgent,
  ReplayMap,
  ReplayOut,
  Share,
} from '@/api/generated'
import type { Turn } from '@/lib/forecast/score'
import { agentKey } from '@/lib/text/format'

export type AgentTurn = Turn & {
  map: ReplayMap
  player: string
  before: ReplayAgent[]
}

export const agentTurns = (r: ReplayOut): AgentTurn[] =>
  (r.maps ?? []).flatMap((map, i) =>
    map.agents.flatMap(({ player, played, shown }, at) =>
      shown.length === 0
        ? []
        : [
            {
              id: `${i} ${player}`,
              taken: [agentKey(played)],
              list: shown.map(agentKey),
              group: String(i),
              map,
              player,
              before: map.agents.slice(0, at),
            },
          ],
    ),
  )

export const lastTime = ({ days, won }: LastTime, to = '') =>
  [
    days === 0
      ? 'the day of their latest map'
      : `${days} ${days === 1 ? 'day' : 'days'} before${to}`,
    won === true && 'won',
    won === false && 'lost',
  ]
    .filter(Boolean)
    .join(', ')

export function playedBefore(
  matches: HistorySeries[],
  key: string,
  { map, player, taken }: Pick<AgentTurn, 'map' | 'player' | 'taken'>,
): Share | undefined {
  const at = matches.findIndex((m) => m.key === key)
  const older = at < 0 ? [] : matches.slice(at + 1)
  const agents = older
    .flatMap((s) => s.games)
    .filter((g) => g.map === map.map)
    .flatMap((g) => g.players.filter((p) => p.name === player && p.agent))
  if (!agents.length) return undefined
  return {
    count: agents.filter((p) => taken.includes(agentKey(p.agent!))).length,
    total: agents.length,
  }
}
