import type { Player, Rate } from '@/api/generated'
import { Unit } from '@/api/generated'
import { makeRate } from './rate'
import { roleOf } from '@/lib/game/val-assets'
import type { Role } from '@/lib/game/val-assets'

export function roleShare(players: Player[], role: Role): Rate {
  const [x, n] = players
    .filter((pl) => !pl.played.hidden)
    .reduce(
      ([a, b], pl) => [
        a +
          pl.agents
            .filter((g) => !g.maps.hidden && roleOf(g.agent) === role)
            .reduce((t, g) => t + g.maps.x, 0),
        b + pl.played.x,
      ],
      [0, 0],
    )
  return makeRate(x, n, Unit.maps)
}
