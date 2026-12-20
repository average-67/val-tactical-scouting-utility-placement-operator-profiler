import { useState } from 'react'
import type { HitCell, Side } from '@/api/generated'
import { MapView, type MapPoint } from '@/components/map/map-view'
import { MapSide } from '@/components/map/use-map-view'
import { Block, Seg } from '@/components/shared/layout'
import { HoldsUp } from '@/components/shared/holds-up'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { mapTitle } from '@/lib/text/format'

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

type HitsBlockProps = { map: string; hits: HitCell[]; grid: number; side?: Side }

// Where the ability hurt an enemy: the victim's cell, counted in rounds. This is recorded damage,
// not an estimate.
export function HitsBlock({ map, hits, grid, side }: HitsBlockProps) {
  const [chosen, setChosen] = useState<string>()
  const { row } = useAccuracyRows()
  const abilities = hitAbilities(hits)
  if (abilities.length === 0) return null
  const ability = chosen && abilities.includes(chosen) ? chosen : abilities[0]
  return (
    <Block
      title={`Where did their ${abilityTitle(ability).toLowerCase()} hit players on ${mapTitle(map)}?`}
      sub="The cell the enemy stood in when the ability hurt them, as rounds with a hit of the team's rounds with the cast on that side. Recorded damage, cells only."
    >
      <div className="mb-3">
        <Seg
          label="Ability"
          value={ability}
          options={abilities.map((a) => [a, abilityTitle(a)] as const)}
          onChange={setChosen}
        />
      </div>
      <MapView
        map={map}
        unit="rounds"
        grid={grid}
        points={hitPoints(hits, ability, grid)}
        side={side ?? MapSide.both}
        defaultMode="heat"
        className="max-w-[720px]"
      />
      <HoldsUp row={row('utility_hit_cells')} unit="rounds" className="mt-2 block" />
    </Block>
  )
}
