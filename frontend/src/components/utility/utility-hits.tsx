import type { HitCell } from '@/api/generated'
import type { MapPoint } from '@/components/map/map-view'
import { abilityTitle, cellToUv } from '@/lib/map/layer'

// The abilities with a hit, the one with most rounds first.
export function hitAbilities(hits: HitCell[]): string[] {
  const rounds = new Map<string, number>()
  for (const h of hits) rounds.set(h.ability, (rounds.get(h.ability) ?? 0) + h.rounds.count)
  return [...rounds].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([a]) => a)
}

export function hitPoints(hits: HitCell[], ability: string, grid: number): MapPoint[] {
  return hits
    .filter((h) => h.ability === ability)
    .map((h) => ({
      id: `${h.side}|${h.cell}`,
      ...cellToUv(h.cell, grid),
      weight: h.rounds.count,
      side: h.side,
      ability,
      label: abilityTitle(ability),
      rate: h.rounds,
    }))
}
