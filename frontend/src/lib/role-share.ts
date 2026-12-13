import type { Player, Rate } from '@/api/generated'
import { sumRate } from '@/components/scout/dash'
import { roleOf } from './val-assets'
import type { Role } from './val-assets'

export function roleShare(players: Player[], role: Role): Rate {
  return sumRate(
    players.map((pl) => ({ ...sumRate(pl.agents.filter((a) => roleOf(a.agent) === role).map((a) => a.maps), 'maps'), n: pl.maps.n })),
    'maps',
  )
}
