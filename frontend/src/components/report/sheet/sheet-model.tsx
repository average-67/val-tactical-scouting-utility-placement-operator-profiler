import type { SheetMap } from '@/api/generated'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import type { useLinks } from '@/hooks/address/use-links'
import { MapImage } from '@/components/shared/pictures/map-image'
import { AGENTS, MAPS, MapImageKind, portrait } from '@/lib/game/val-assets'
import { SlotKind } from '@/lib/report/report-store'
import { still } from '@/lib/game/head-art'
import { capitalise, mapTitle } from '@/lib/text/format'
import type { BoardDef, Entity, MapChoice } from '@/components/report/editor/dnd'
import { BIG_MAP } from './sheet-size'

export const MapArt = ({ map, agent }: { map: string; agent?: string }) => (
  <>
    <img src={still(map)} alt="" />
    {agent && <img src={portrait(agent)} alt="" />}
  </>
)

type Links = ReturnType<typeof useLinks>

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
    icon: <AgentIcon name={a} size={48} />,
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
