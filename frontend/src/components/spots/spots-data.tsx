import { Evidence } from '@/api/generated'
import type { Spot, SpotsOut } from '@/api/generated'
import type { Line } from '@/components/shared/layout'
import { RateText } from '@/components/shared/rate'
import type { MapPoint } from '@/components/map/map-view'
import { MapSide } from '@/components/map/use-map-view'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { repeatsFirst } from '@/lib/stats/flags'
import { matchesAgent } from '@/lib/game/agents'
import { sideWord, capitalise } from '@/lib/text/format'
import { solid } from '@/lib/stats/rate'

export type Removal = { label: string; run: () => void }

export type SpotFilters = {
  side: MapSide
  agent: string[]
  player: string[]
  ability?: string
  theirs: boolean
}

type SearchKey = 'side' | 'agent' | 'player' | 'ability'

type RemovalArgs = {
  filters: SpotFilters
  sideParam?: Spot['side']
  pin?: string
  clear: (key: SearchKey) => void
  setTheirs: (on: boolean) => void
  setPin: (id?: string) => void
}

export const spotId = (s: Spot) => `${s.cell}|${s.agent}|${s.ability}|${s.side}|${s.rounds.x}`

export const spotShare = (s: Spot) => (s.rounds.n ? s.rounds.x / s.rounds.n : 0)

export const spotKeep = (f: SpotFilters) => (s: Spot) =>
  (f.side === MapSide.both || s.side === f.side) &&
  matchesAgent(s.agent, f.agent) &&
  (!f.player.length || f.player.some((p) => s.players.includes(p))) &&
  (!f.ability || s.ability === f.ability) &&
  (!f.theirs || s.evidence === Evidence.repeats)

export const spotList = (spots: Spot[], keep: (s: Spot) => boolean, pin?: string) =>
  spots
    .filter((s) => keep(s) && (!pin || spotId(s) === pin))
    .sort((a, b) => repeatsFirst(a, b) || spotShare(b) - spotShare(a))

export const habitSpots = (kept: Spot[]) => kept.filter((s) => s.evidence === Evidence.repeats)

export const kpiSpots = (kept: Spot[], habits: Spot[]) =>
  (habits.length ? habits : [...kept].sort((a, b) => spotShare(b) - spotShare(a))).slice(0, 4)

export function activeRemovals({
  filters,
  sideParam,
  pin,
  clear,
  setTheirs,
  setPin,
}: RemovalArgs): Removal[] {
  const { agent, player, ability, theirs } = filters
  return [
    sideParam && {
      label: `Remove Side: ${capitalise(sideWord(sideParam))}`,
      run: () => clear('side'),
    },
    agent.length > 0 && {
      label: `Remove Agent: ${agent.map(capitalise).join(', ')}`,
      run: () => clear('agent'),
    },
    player.length > 0 && {
      label: `Remove Player: ${player.join(', ')}`,
      run: () => clear('player'),
    },
    ability && {
      label: `Remove Ability: ${abilityTitle(ability)}`,
      run: () => clear('ability'),
    },
    theirs && { label: 'Show all spots', run: () => setTheirs(false) },
    pin && { label: 'Remove pin', run: () => setPin(undefined) },
  ].filter((x): x is Removal => !!x)
}

export const spotPoints = (
  kept: Spot[],
  grid: SpotsOut['grid'] | undefined,
  rank: Map<string, number>,
): MapPoint[] =>
  kept.map((s) => ({
    id: spotId(s),
    ...cellToUv(s.cell, grid),
    weight: s.rounds.x,
    side: s.side,
    agent: capitalise(s.agent),
    ability: s.ability,
    label: `${abilityTitle(s.ability)}${s.evidence === Evidence.repeats ? ', their habit' : ''}`,
    rate: s.rounds,
    badge: rank.get(spotId(s)),
    ring: s.evidence === Evidence.repeats,
    tip: (
      <div className="text-muted-foreground">
        League <RateText rate={s.league} compact />, {s.players.join(', ')}
      </div>
    ),
  }))

export function spotLines(kept: Spot[], habits: Spot[]): Line[] {
  const repeated = [...kept]
    .filter((s) => solid(s.rounds))
    .sort((a, b) => spotShare(b) - spotShare(a))
  if (habits.length)
    return habits.slice(0, 3).map((s) => ({
      lead: `Expect ${capitalise(s.agent)}'s ${abilityTitle(s.ability).toLowerCase()} on ${sideWord(s.side)}.`,
      rest: (
        <>
          Same place in <RateText rate={s.rounds} />, league <RateText rate={s.league} />.
        </>
      ),
    }))
  return repeated.slice(0, 2).map((s, i) => ({
    lead: `${capitalise(s.agent)}'s ${abilityTitle(s.ability).toLowerCase()} repeats on ${sideWord(s.side)}.`,
    rest: (
      <>
        Same place in <RateText rate={s.rounds} />, league <RateText rate={s.league} />.
        {i === 0 &&
          ' Not yet their habit: that takes a setup in 4 or more maps, well above the league.'}
      </>
    ),
  }))
}

export const abilityChoices = (d?: SpotsOut) =>
  (d?.abilities ?? [])
    .map((a) => ({
      value: a.ability,
      label: abilityTitle(a.ability),
      note: `${a.rounds.x}/${a.rounds.n} rounds`,
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
