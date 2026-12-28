import { Side, type Spot, type SpotsOut } from '@/api/generated'
import { cellToUv } from '@/lib/map/layer'
import { solid } from '@/lib/stats/shapes'

/** How close a mark must be to a spot to count, in metres: the size of a small site. */
export const WITHIN_M = 10

const HUNTS = 5
const USUAL = 3
const TRAP = 'placeable'
/** What stays where it lands. Smokes are out: they reach the map from anywhere. */
const KINDS = [TRAP, 'wall', 'stall', 'recon', 'flash']
const SPAWN = 'Defender spawn'

export type Hunt = {
  id: string
  agent: string
  ability: string
  /** set down where the player stands; the others fly from there */
  trap: boolean
  /** their most used spots, most rounds first */
  spots: Spot[]
}

/** What to look for on their defence: traps first, then what else they use from the same spots. */
export function hunts({ spots, abilities }: Pick<SpotsOut, 'spots' | 'abilities'>): Hunt[] {
  const kindOf = (ability: string) => abilities.find((a) => a.ability === ability)?.cls ?? ''
  const theirs = spots
    .filter(
      (s) =>
        s.side === Side.defender &&
        s.callout !== SPAWN &&
        solid(s.rounds) &&
        KINDS.includes(kindOf(s.ability)),
    )
    .toSorted((a, b) => b.rounds.count - a.rounds.count)
  const idOf = (s: Spot) => `${s.agent} ${s.ability}`
  return [...new Set(theirs.map(idOf))]
    .map((id) => {
      const own = theirs.filter((s) => idOf(s) === id)
      const [{ agent, ability }] = own
      return { id, agent, ability, trap: kindOf(ability) === TRAP, spots: own.slice(0, USUAL) }
    })
    .toSorted((a, b) => Number(b.trap) - Number(a.trap))
    .slice(0, HUNTS)
}

export type Mark = { u: number; v: number }

/** The spot nearest to a mark, if one is close enough. */
export function spotNear(
  mark: Mark,
  spots: Spot[],
  { grid, metre }: Pick<SpotsOut, 'grid' | 'metre'>,
) {
  const far = (s: Spot) => {
    const { u, v } = cellToUv(s.cell, grid)
    return Math.hypot(u - mark.u, v - mark.v) / metre
  }
  return spots
    .filter((s) => far(s) <= WITHIN_M)
    .toSorted((a, b) => far(a) - far(b))
    .at(0)
}
