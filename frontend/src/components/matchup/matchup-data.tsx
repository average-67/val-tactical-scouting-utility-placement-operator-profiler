import { Evidence, Side } from '@/api/generated'
import type { MatchupOut } from '@/api/generated'
import { AbilityIcon } from '@/components/shared/icons'
import type { Line } from '@/components/shared/layout'
import { RateText } from '@/components/shared/rate'
import type { MapPoint } from '@/components/map/map-view'
import { sideWord } from '@/lib/text/format'
import { apart, LABEL, SHORT } from '@/lib/stats/habits'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { percent, solid } from '@/lib/stats/rate'
import { errorOf } from '@/lib/query/api'

export type MatchupHabit = MatchupOut['habits'][number]
export type MatchupCounter = MatchupOut['counters'][number]
type MatchupMapRow = MatchupOut['team']['maps'][number]

export type MapPair = { map: string; t: MatchupMapRow; o?: MatchupMapRow }

export const habitLabel = (h: MatchupHabit) =>
  `${SHORT[h.key]}${h.side ? `, ${sideWord(h.side)}` : ''}`

export const habitDiffs = (m: MatchupOut) =>
  m.habits.filter((h) => apart(h.team, h.opponent) !== 0 && h.evidence === Evidence.repeats)

export const habitKpis = (m: MatchupOut, diffs: MatchupHabit[]) =>
  [...diffs, ...m.habits.filter((h) => !diffs.includes(h))].slice(0, 4)

export const mapPairs = (m: MatchupOut): MapPair[] =>
  m.team.maps.map((t) => ({ map: t.map, t, o: m.opponent.maps.find((x) => x.map === t.map) }))

export const edgeMap = (pairs: MapPair[]) =>
  pairs
    .flatMap((x) => (x.o && solid(x.t.rounds) && solid(x.o.rounds) ? [{ ...x, o: x.o }] : []))
    .sort(
      (a, b) =>
        percent(b.o.rounds) - percent(b.t.rounds) - (percent(a.o.rounds) - percent(a.t.rounds)),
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
        {them} <RateText rate={h.team} />, {us} <RateText rate={h.opponent} />.
      </>
    ),
  }))
}

export const counterPoints = (counters: MatchupCounter[]): MapPoint[] =>
  counters.map((c) => ({
    id: counterId(c),
    ...cellToUv(c.spot_cell),
    weight: c.hit.x,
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
              {n.count.x}/{n.count.n} casts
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
