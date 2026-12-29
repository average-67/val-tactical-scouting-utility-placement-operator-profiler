import type { SheetMap } from '@/api/generated'
import { Weapon } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { AbilityIcon } from '@/components/shared/icons'
import type { useLinks } from '@/hooks/use-links'
import { MapImage } from '@/components/shared/map-image'
import { abilityTitle } from '@/lib/map/layer'
import { AGENTS, MAPS, MapImageKind, portrait, weaponImage } from '@/lib/game/val-assets'
import { SlotKind } from '@/lib/report/report-store'
import { still } from '@/lib/game/head-art'
import { LABEL } from '@/lib/stats/habits'
import type { SheetPicks } from '@/lib/report/sheet-picks'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'
import type { BoardDef, Entity, MapChoice } from './dnd'
import type { Tendency } from './report'
import { BIG_MAP } from './sheet-size'

/** A map's picture, with an agent in front of it when the call is about one. */
export const MapArt = ({ map, agent }: { map: string; agent?: string }) => (
  <>
    <img src={still(map)} alt="" />
    {agent && <img src={portrait(agent)} alt="" />}
  </>
)

const mapDrag = (map: string) => ({ name: mapTitle(map), kind: SlotKind.map })

type Links = ReturnType<typeof useLinks>

type TendencyNames = { them?: string; us?: string; links?: Links; ourLinks?: Links }

export function tendencyItems(
  picks: SheetPicks,
  { them = 'They', us = 'We', links, ourLinks }: TendencyNames = {},
): Tendency[] {
  const { likelyBan, top, operator: held, bestPlant, hit, bestPistol } = picks
  const items: Tendency[] = []
  if (likelyBan)
    items.push({
      art: <MapArt map={likelyBan.map} />,
      ban: true,
      label: `${them} ban most`,
      name: mapTitle(likelyBan.map),
      rate: likelyBan.veto.bans,
      unit: 'series',
      drag: mapDrag(likelyBan.map),
      link: links?.map(likelyBan.map),
    })
  if (top)
    items.push({
      art: <MapArt map={top.map} agent={top.agent} />,
      icon: <AbilityIcon ability={top.ability} size={28} />,
      label: `${capitalise(top.agent)}, before 20 s`,
      name: abilityTitle(top.ability),
      sub: `${mapTitle(top.map)}, ${sideWord(top.side)}`,
      rate: top.early,
      unit: 'casts',
      link: links?.ability(top.ability, top.map),
    })
  if (held)
    items.push({
      art: <MapArt map={held.map} />,
      icon: (
        <img src={weaponImage(Weapon.operator)} alt="Operator" className="rp-opimg h-8 w-auto" />
      ),
      label: `${them} Operator rounds`,
      name: held.operator.main_holder ?? 'A player',
      sub: mapTitle(held.map),
      rate: held.hold,
      link: held.operator.main_holder
        ? links?.player(held.operator.main_holder, held.map)
        : undefined,
    })
  if (bestPlant)
    items.push({
      art: <MapArt map={bestPlant.map} />,
      label: LABEL.post_plant,
      name: mapTitle(bestPlant.map),
      rate: bestPlant.post_plant.rate,
      drag: mapDrag(bestPlant.map),
      link: links?.map(bestPlant.map),
    })
  if (hit) {
    const ours = hit.clear_with[0]
    items.push({
      art: <MapArt map={hit.map} />,
      icon: <AbilityIcon ability={ours.ability} size={28} />,
      label: `${us} can reach`,
      name: abilityTitle(ours.ability),
      sub: `Their ${abilityTitle(hit.ability).toLowerCase()}, ${mapTitle(hit.map)}`,
      rate: ours.count,
      unit: 'casts',
      link: ourLinks?.ability(ours.ability, hit.map),
    })
  } else if (bestPistol)
    items.push({
      art: <MapArt map={bestPistol.map} />,
      label: LABEL.pistol,
      name: mapTitle(bestPistol.map),
      rate: bestPistol.pistol.rate,
      drag: mapDrag(bestPistol.map),
      link: links?.map(bestPistol.map),
    })
  return items
}

export const sheetBoard = (maps: SheetMap[], links: Links): BoardDef => ({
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
    go: links.agent(a),
  })),
  map: [...MAPS].map((m) => ({
    name: mapTitle(m),
    icon: <MapImage map={m} {...BIG_MAP} />,
    go: links.map(m),
  })),
})

export const agentPool = (maps: SheetMap[], links: Links): Entity[] =>
  [
    ...new Set([
      ...maps.flatMap((m) => m.comp?.comp ?? []),
      ...maps.flatMap((m) => m.defaults.map((d) => d.agent)),
    ]),
  ]
    .sort()
    .map((agent) => ({
      name: capitalise(agent),
      icon: <AgentIcon name={agent} size={32} />,
      go: links.agent(agent),
    }))

export const mapChoices = (maps: SheetMap[]): MapChoice[] =>
  maps.map((m) => ({
    id: m.map,
    label: mapTitle(m.map),
    node: <MapImage map={m.map} kind={MapImageKind.map} width={280} height={280} />,
  }))
