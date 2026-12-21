import type { Spot, SpotsOut } from '@/api/generated'
import type { Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import type { MapPoint } from '@/components/map/map-view'
import { MapSide } from '@/components/map/use-map-view'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { matchesAgent } from '@/lib/game/agents'
import { sideWord, capitalise } from '@/lib/text/format'
import { solid } from '@/lib/stats/shapes'

export type Removal = { label: string; run: () => void }

export type SpotFilters = {
  side: MapSide
  agent: string[]
  player: string[]
  ability?: string
}

type SearchKey = 'side' | 'agent' | 'player' | 'ability'

type RemovalArgs = {
  filters: SpotFilters
  sideParam?: Spot['side']
  pin?: string
  clear: (key: SearchKey) => void
  setPin: (id?: string) => void
}

const idBase = (s: Spot) => `${s.cell}|${s.agent}|${s.ability}|${s.side}|${s.rounds.count}`
const ids = new WeakMap<Spot, string>()

// Two spots of one cell can share agent, ability, side and rounds: the later one in the answer's
// (fixed) order gets a counter, so every id on a page is unique and the first keeps its old pin.
export function numberSpots(spots: Spot[]) {
  const seen = new Map<string, number>()
  for (const s of spots) {
    const base = idBase(s)
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    ids.set(s, n ? `${base}|${n}` : base)
  }
}

export const spotId = (s: Spot) => ids.get(s) ?? idBase(s)

export const spotShare = (s: Spot) => (s.rounds.total ? s.rounds.count / s.rounds.total : 0)

export const spotKeep = (f: SpotFilters) => (s: Spot) =>
  (f.side === MapSide.both || s.side === f.side) &&
  matchesAgent(s.agent, f.agent) &&
  (!f.player.length || f.player.some((p) => s.players.includes(p))) &&
  (!f.ability || s.ability === f.ability)

export const spotList = (spots: Spot[], keep: (s: Spot) => boolean, pin?: string) =>
  spots
    .filter((s) => keep(s) && (!pin || spotId(s) === pin))
    .sort((a, b) => spotShare(b) - spotShare(a))

export const kpiSpots = (kept: Spot[]) =>
  [...kept].sort((a, b) => spotShare(b) - spotShare(a)).slice(0, 4)

export function activeRemovals({ filters, sideParam, pin, clear, setPin }: RemovalArgs): Removal[] {
  const { agent, player, ability } = filters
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
    weight: s.rounds.count,
    side: s.side,
    agent: capitalise(s.agent),
    ability: s.ability,
    label: `${abilityTitle(s.ability)}`,
    rate: s.rounds,
    badge: rank.get(spotId(s)),
    tip: (
      <div className="text-muted-foreground">
        League <Share share={s.league} unit="rounds" percent compact />, {s.players.join(', ')}
      </div>
    ),
  }))

export function spotLines(kept: Spot[]): Line[] {
  return kept
    .filter((s) => solid(s.rounds))
    .sort((a, b) => spotShare(b) - spotShare(a))
    .slice(0, 3)
    .map((s) => ({
      lead: `${capitalise(s.agent)}'s ${abilityTitle(s.ability).toLowerCase()} on ${sideWord(s.side)} is cast from the same spot.`,
      rest: (
        <>
          In <Share share={s.rounds} unit="rounds" percent />, league{' '}
          <Share share={s.league} unit="rounds" percent />.
        </>
      ),
    }))
}

export const abilityChoices = (d?: SpotsOut) =>
  (d?.abilities ?? [])
    .map((a) => ({
      value: a.ability,
      label: abilityTitle(a.ability),
      note: `${a.rounds.count}/${a.rounds.total} rounds`,
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
