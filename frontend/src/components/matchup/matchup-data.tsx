import { Side } from '@/api/generated'
import type { MatchupOut } from '@/api/generated'
import { AbilityIcon } from '@/components/shared/icons'
import type { MapPoint } from '@/components/map/map-view'
import { shareText } from '@/lib/stats/shapes'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { errorOf } from '@/lib/query/api'

export type MatchupHabit = MatchupOut['habits'][number]
export type MatchupCounter = MatchupOut['counters'][number]
type MatchupMapRow = MatchupOut['team']['maps'][number]

export type MapPair = { map: string; t: MatchupMapRow; o?: MatchupMapRow }

export const mapPairs = (m: MatchupOut): MapPair[] =>
  m.team.maps.map((t) => ({ map: t.map, t, o: m.opponent.maps.find((x) => x.map === t.map) }))

const NEVER = { count: 0, total: 0 }

export function poolPairs(m: MatchupOut, pool: string[]): MapPair[] {
  const ours = mapPairs(m)
  const theirs = m.opponent.maps
    .filter((o) => pool.includes(o.map) && !ours.some((x) => x.map === o.map))
    .map((o) => ({ map: o.map, t: { ...o, maps: NEVER, rounds: NEVER }, o }))
  return [
    ...ours.filter((x) => pool.includes(x.map)),
    ...theirs,
    ...ours.filter((x) => !pool.includes(x.map)),
  ]
}

export const counterId = (c: MatchupCounter) => `${c.spot_cell}${c.ability}`

export const shownOf = (picked: string | undefined, options: string[]) =>
  picked && options.includes(picked) ? picked : options[0]

export const sideMapOf = (picked: string | undefined, sideMaps: string[], hitMaps: string[]) =>
  picked && sideMaps.includes(picked)
    ? picked
    : (hitMaps.find((x) => sideMaps.includes(x)) ?? sideMaps[0])

export const counterPoints = (counters: MatchupCounter[]): MapPoint[] =>
  counters.map((c) => ({
    id: counterId(c),
    ...cellToUv(c.spot_cell),
    weight: c.hit.count,
    side: Side.defender,
    ability: c.ability,
    label: `${abilityTitle(c.ability)}, their defence`,
    rate: c.hit,
    tip: (
      <ul className="mt-1 space-y-0.5">
        {c.clear_with.map((n) => (
          <li key={n.ability} className="flex items-center gap-1.5 text-muted-foreground">
            <AbilityIcon ability={n.ability} size={14} />
            our {abilityTitle(n.ability).toLowerCase()}{' '}
            <span className="xn">{shareText(n.count, 'casts')}</span>
          </li>
        ))}
      </ul>
    ),
  }))

export const isNoMaps = (res: { status: number; data: unknown } | undefined) => {
  const err = res?.status === 422 ? errorOf(res) : undefined
  return err?.code === 'invalid_opponent' && err.params?.reason === 'no_games_in_window'
}

export const SIDES = [
  ['attacker', 'Attack'],
  ['defender', 'Defence'],
] as const
