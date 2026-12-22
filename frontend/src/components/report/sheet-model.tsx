import type { SheetMap } from '@/api/generated'
import { Weapon } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { AbilityIcon } from '@/components/shared/icons'
import { MapImage } from '@/components/shared/map-image'
import { abilityTitle } from '@/lib/map/layer'
import { AGENTS, MAPS, MapImageKind, weaponImage } from '@/lib/game/val-assets'
import { SlotKind } from '@/lib/report/report-store'
import type { SheetPicks } from '@/lib/report/sheet-picks'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'
import type { BoardDef, Entity, MapChoice } from './dnd'
import type { Tendency } from './report'
import { BIG_MAP } from './sheet-size'

const mapDrag = (map: string) => ({ name: mapTitle(map), kind: SlotKind.map })

export function tendencyItems(picks: SheetPicks, them = 'They', us = 'We'): Tendency[] {
  const { likelyBan, top, operator: held, bestPlant, hit, bestPistol } = picks
  const items: Tendency[] = []
  if (likelyBan)
    items.push({
      icon: <MapImage map={likelyBan.map} {...BIG_MAP} />,
      label: `${them} ban most`,
      name: mapTitle(likelyBan.map),
      rate: likelyBan.veto.bans,
      unit: 'series',
      drag: mapDrag(likelyBan.map),
    })
  if (top)
    items.push({
      icon: <AbilityIcon ability={top.ability} size={44} />,
      label: `${capitalise(top.agent)}, before 20 s`,
      name: abilityTitle(top.ability),
      sub: `${mapTitle(top.map)}, ${sideWord(top.side)}`,
      rate: top.early,
      unit: 'casts',
    })
  if (held)
    items.push({
      icon: (
        <img src={weaponImage(Weapon.operator)} alt="Operator" className="rp-opimg h-11 w-auto" />
      ),
      label: `${them} Operator`,
      name: held.operator.main_holder ?? 'A player',
      sub: mapTitle(held.map),
      rate: held.hold,
    })
  if (bestPlant)
    items.push({
      icon: <MapImage map={bestPlant.map} {...BIG_MAP} />,
      label: `${them} after the plant`,
      name: mapTitle(bestPlant.map),
      rate: bestPlant.post_plant.rate,
      drag: mapDrag(bestPlant.map),
    })
  if (hit) {
    const ours = hit.clear_with[0]
    items.push({
      icon: <AbilityIcon ability={ours.ability} size={44} />,
      label: `${us} can reach`,
      name: abilityTitle(ours.ability),
      sub: `Their ${abilityTitle(hit.ability).toLowerCase()}, ${mapTitle(hit.map)}`,
      rate: ours.count,
      unit: 'casts',
    })
  } else if (bestPistol)
    items.push({
      icon: <MapImage map={bestPistol.map} {...BIG_MAP} />,
      label: `${them} pistols won`,
      name: mapTitle(bestPistol.map),
      rate: bestPistol.pistol.rate,
      drag: mapDrag(bestPistol.map),
    })
  return items
}

export const sheetBoard = (maps: SheetMap[]): BoardDef => ({
  title: 'Veto and comps',
  noun: 'agent',
  rows: [
    { id: 'bans', label: 'Map bans', kind: SlotKind.map, max: 4, items: [] },
    { id: 'picks', label: 'Map picks', kind: SlotKind.map, max: 2, items: [] },
    { id: 'decider', label: 'Decider', kind: SlotKind.map, max: 1, items: [] },
    ...maps.map((m) => ({
      id: `comp-${m.map}`,
      label: `${mapTitle(m.map)} comp`,
      kind: SlotKind.entity,
      max: 5,
      items: [],
    })),
  ],
  entity: [...AGENTS].map((a) => ({
    name: capitalise(a),
    icon: <AgentIcon name={a} size={44} />,
  })),
  map: [...MAPS].map((m) => ({
    name: mapTitle(m),
    icon: <MapImage map={m} {...BIG_MAP} />,
  })),
})

export const agentPool = (maps: SheetMap[]): Entity[] =>
  [
    ...new Set([
      ...maps.flatMap((m) => m.comp?.comp ?? []),
      ...maps.flatMap((m) => m.defaults.map((d) => d.agent)),
    ]),
  ]
    .map(capitalise)
    .sort()
    .map((name) => ({ name, icon: <AgentIcon name={name} size={32} /> }))

export const mapChoices = (maps: SheetMap[]): MapChoice[] =>
  maps.map((m) => ({
    id: m.map,
    label: mapTitle(m.map),
    node: <MapImage map={m.map} kind={MapImageKind.map} width={280} height={280} />,
  }))
