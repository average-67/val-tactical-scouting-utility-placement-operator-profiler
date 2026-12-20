import { Side } from '@/api/generated'
import type { MatchupOut } from '@/api/generated'
import { AbilityIcon } from '@/components/shared/icons'
import type { Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import type { MapPoint } from '@/components/map/map-view'
import { sideWord } from '@/lib/text/format'
import { apart, LABEL, SHORT } from '@/lib/stats/habits'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { percentOf, solid } from '@/lib/stats/shapes'
import { errorOf } from '@/lib/query/api'

export type MatchupHabit = MatchupOut['habits'][number]
export type MatchupCounter = MatchupOut['counters'][number]
type MatchupMapRow = MatchupOut['team']['maps'][number]

export type MapPair = { map: string; t: MatchupMapRow; o?: MatchupMapRow }

export const habitLabel = (h: MatchupHabit) =>
  `${SHORT[h.key]}${h.side ? `, ${sideWord(h.side)}` : ''}`

export const habitDiffs = (m: MatchupOut) => m.habits.filter((h) => apart(h.team, h.opponent) !== 0)

export const habitKpis = (m: MatchupOut, diffs: MatchupHabit[]) =>
  [...diffs, ...m.habits.filter((h) => !diffs.includes(h))].slice(0, 4)

export const mapPairs = (m: MatchupOut): MapPair[] =>
  m.team.maps.map((t) => ({ map: t.map, t, o: m.opponent.maps.find((x) => x.map === t.map) }))

export const edgeMap = (pairs: MapPair[]) =>
  pairs
    .flatMap((x) => (x.o && solid(x.t.rounds) && solid(x.o.rounds) ? [{ ...x, o: x.o }] : []))
    .sort(
      (a, b) =>
        percentOf(b.o.rounds) -
        percentOf(b.t.rounds) -
        (percentOf(a.o.rounds) - percentOf(a.t.rounds)),
    )[0]

export const counterId = (c: MatchupCounter) => `${c.spot_cell}${c.ability}`

export const shownOf = (picked: string | undefined, options: string[]) =>
  picked && options.includes(picked) ? picked : options[0]

export const sideMapOf = (picked: string | undefined, sideMaps: string[], hitMaps: string[]) =>
  picked && sideMaps.includes(picked)
    ? picked
    : (hitMaps.find((x) => sideMaps.includes(x)) ?? sideMaps[0])

export function habitLines(diffs: MatchupHabit[], them: string, us: string): Line[] {
  return diffs.slice(0, 3).map((h) => ({
    lead: `${LABEL[h.key]}${h.side ? ` on ${sideWord(h.side)}` : ''}: ${apart(h.team, h.opponent) > 0 ? them : us} more.`,
    rest: (
      <>
        {them} <Share share={h.team} unit="rounds" percent />, {us}{' '}
        <Share share={h.opponent} unit="rounds" percent />.
      </>
    ),
  }))
}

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
            <span className="xn">
              {n.count.count}/{n.count.total} casts
            </span>
          </li>
        ))}
      </ul>
    ),
  }))

export const isNoMaps = (res: { status: number; data: unknown } | undefined) => {
  const err = res?.status === 422 ? errorOf(res) : undefined
  return err?.code === 'invalid_opponent' && err.params?.reason === 'no_games_in_window'
}
