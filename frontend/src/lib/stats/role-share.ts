import type { Player, Share } from '@/api/generated'
import { sumShares } from '@/lib/stats/shapes'
import { roleOf } from '@/lib/game/val-assets'
import type { Role } from '@/lib/game/val-assets'

export function roleShare(players: Player[], role: Role): Share {
  return sumShares(
    players.map((pl) => ({
      count: pl.agents
        .filter((g) => roleOf(g.agent) === role)
        .reduce((t, g) => t + g.maps.count, 0),
      total: pl.played.count,
    })),
  )
}
