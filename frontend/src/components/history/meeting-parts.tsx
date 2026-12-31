import { type HistorySeries, VetoWho } from '@/api/generated'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { MapArt } from '@/components/shared/pictures/map-image'
import { MAPS } from '@/lib/game/val-assets'
import { listed } from '@/lib/stats/tip'
import { capitalise, mapTitle } from '@/lib/text/format'
import type { GameCard } from './meeting-card'

export const meetingArt = ({ games: [first] }: HistorySeries) =>
  first && MAPS.has(first.map) && <MapArt map={first.map} />

export const gameCard: GameCard = ({ map, won, score, picked_by: who, agents }, names) => ({
  title: mapTitle(map),
  sub: listed(
    won !== null && (won ? 'Won' : 'Lost'),
    who ? (who === VetoWho.both ? 'decider' : `picked by ${names[who]}`) : undefined,
  ),
  value: `${score.count}:${score.total - score.count}`,
  strips: agents.length
    ? [
        {
          name: 'Their agents',
          icons: agents.map((a) => ({ name: capitalise(a), icon: <AgentIcon name={a} /> })),
        },
      ]
    : undefined,
})
