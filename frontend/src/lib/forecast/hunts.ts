import { Side, type Spot, type SpotsOut } from '@/api/generated'
import { cellToUv } from '@/lib/map/layer'
import { solid } from '@/lib/stats/shapes'

export const WITHIN_M = 10

const HUNTS = 5
const USUAL = 3
const TRAP = 'placeable'
const KINDS = [TRAP, 'wall', 'stall', 'recon', 'flash']
export const SPAWN = 'Defender spawn'

export type Hunt = {
  id: string
  agent: string
  ability: string
  trap: boolean
  spots: Spot[]
}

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
