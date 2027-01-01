import type { MapDuel } from '@/api/generated'
import type { Pair } from '@/components/shared/charts/pair-counts'

export const DuelMode = {
  all: 'all',
  first: 'first',
  trade: 'trade',
  damage: 'damage',
  operator: 'operator',
} as const
export type DuelMode = (typeof DuelMode)[keyof typeof DuelMode]

export const DuelSide = { ours: 'player', theirs: 'against' } as const
export type DuelSide = (typeof DuelSide)[keyof typeof DuelSide]

type Tally = [mine: number, theirs: number]

const COUNTED: Record<DuelMode, (d: MapDuel) => Tally> = {
  all: (d) => [d.kills, d.deaths],
  first: (d) => [d.first_kills, d.first_deaths],
  trade: (d) => [d.trade_kills, d.trade_deaths],
  damage: (d) => [d.damage, d.damage_taken],
  operator: (d) => [d.operator_kills, d.operator_deaths],
}

export function busiest(duels: MapDuel[], side: DuelSide): string[] {
  const met = new Map<string, number>()
  duels.forEach((d) => met.set(d[side], (met.get(d[side]) ?? 0) + d.kills + d.deaths))
  return [...met.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name]) => name)
}

export function tally(duels: MapDuel[], mode: DuelMode, side: DuelSide = DuelSide.ours): Tally {
  const [ours, theirs] = duels
    .map((d) => COUNTED[mode](d))
    .reduce(([a, b], [x, y]) => [a + x, b + y], [0, 0])
  return side === DuelSide.ours ? [ours, theirs] : [theirs, ours]
}

export function duelPair(
  duels: MapDuel[],
  player: string,
  against: string,
  mode: DuelMode,
): Pair | undefined {
  const met = duels.filter((d) => d.player === player && d.against === against)
  if (met.length === 0) return undefined
  const [mine, theirs] = tally(met, mode)
  const total = mine + theirs
  return { left: { count: mine, total }, right: { count: theirs, total } }
}
