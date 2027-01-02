import type { MapRecord, Player, SheetMap, Share, VetoStep } from '@/api/generated'
import type { BlockRow } from '@/lib/report/csv'
import type { ReadyLayout } from '@/lib/report/layouts'
import { abilityTitle } from '@/lib/map/layer'
import { LABEL } from '@/lib/stats/habits'
import { live } from '@/lib/stats/shapes'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'

export const setupKey = (d: SheetMap['defaults'][number]) =>
  `${d.cell}${d.agent}${d.ability}${d.side}`

export type MeterRow = { k: string; label: string; share: Share }

export const metersOf = (m: SheetMap): MeterRow[] =>
  [
    {
      k: 'operator',
      label: m.operator.main_holder ? `Operator, ${m.operator.main_holder}` : 'With the Operator',
      share: m.operator.hold,
    },
    { k: 'pistol', label: LABEL.pistol, share: m.pistol.rate },
    { k: 'plant', label: LABEL.post_plant, share: m.post_plant.rate },
  ].flatMap((x) => (live(x.share) ? [{ ...x, share: x.share }] : []))

export const mostBanned = (maps: SheetMap[]) =>
  maps.toSorted((a, b) => (b.veto?.bans.count ?? 0) - (a.veto?.bans.count ?? 0))

type Tags = { team: string; opponent?: string }

export type OrderStep = { label: string; map: string; ban: boolean }

export const orderOf = (order: VetoStep[], { team, opponent = 'They' }: Tags): OrderStep[] =>
  order.map(({ step, who, action, map }) => ({
    label: who === 'both' ? 'Decider' : `${step} ${who === 'team' ? team : opponent} ${action}`,
    map,
    ban: action === 'ban',
  }))

export type VetoTile = {
  map: string
  label: string
  ban: boolean
  picks?: Share
  bans?: Share
  won?: Share
}

type VetoAsk = { maps: SheetMap[]; records?: MapRecord[]; order: OrderStep[]; tag: string }

export function vetoTiles({ maps, records = [], order, tag }: VetoAsk, pool?: string[]) {
  const of = (map: string) => {
    const veto = maps.find((m) => m.map === map)?.veto
    return {
      map,
      picks: live(veto?.picks) ? veto.picks : undefined,
      bans: live(veto?.bans) ? veto.bans : undefined,
      won: records.find((r) => r.map === map && live(r.maps))?.maps,
    }
  }
  const more = (t: ReturnType<typeof of>) => (t.picks?.count ?? 0) - (t.bans?.count ?? 0)
  const steps: VetoTile[] = order.map(({ map, label, ban }) => ({ ...of(map), label, ban }))
  const rest = maps
    .filter((m) => live(m.veto?.bans) && (!pool?.length || pool.includes(m.map)))
    .map((m) => of(m.map))
    .filter((t) => !order.some((s) => s.map === t.map))
    .toSorted((a, b) => more(b) - more(a))
    .map((t) => ({ ...t, ban: more(t) < 0, label: `${tag} ${more(t) < 0 ? 'avoid' : 'want'}` }))
  return [...steps, ...rest]
}

export const vetoRows = (tiles: VetoTile[]): BlockRow[] =>
  tiles.flatMap(({ map, label, picks, bans, won }) => {
    const row = { keys: [`veto:${map}`], item: mapTitle(map), itemKey: `veto:${map}:name` }
    const counts = (
      [
        ['Picked', picks, 'series'],
        ['Banned', bans, 'series'],
        ['Won', won, 'maps'],
      ] as const
    ).flatMap(([detail, share, unit]) => (share ? [{ ...row, detail, share, unit }] : []))
    return [{ ...row, detail: [{ k: `veto:${map}:label`, text: label }] }, ...counts]
  })

const BESIDE = 3
export const poolOf = (p: Player) => p.agents.filter((a) => a.games.count > 0).slice(0, 1 + BESIDE)

export const lineupRows = (lineup: Player[]): BlockRow[] =>
  lineup.flatMap((p) =>
    poolOf(p).map((a) => ({
      keys: [`player:${p.name}`],
      item: p.name,
      detail: capitalise(a.agent),
      share: a.games,
      unit: 'maps',
    })),
  )

export const mapRows = (m: SheetMap): BlockRow[] => [
  ...(m.comp?.comp?.length
    ? [{ item: 'Agents', detail: m.comp.comp.map(capitalise).join(', ') }]
    : []),
  ...m.defaults.map((d) => ({
    keys: [setupKey(d)],
    item: d.callout ?? 'Open ground',
    itemKey: `place:${setupKey(d)}`,
    detail: `${capitalise(d.agent)}, ${abilityTitle(d.ability)}, ${sideWord(d.side)}`,
    share: d.rounds,
    unit: 'rounds',
  })),
  ...metersOf(m).map((x) => ({
    keys: [x.k],
    list: 'meters',
    item: x.label,
    itemKey: `label:${x.k}`,
    share: x.share,
    unit: 'rounds',
  })),
]

export const layoutsOf = (ids: string[]): ReadyLayout[] => {
  const maps = ids.filter((id) => id.startsWith('map:'))
  return [
    { id: 'full', label: 'Full report' },
    { id: 'page', label: 'One page', sections: ['keys', 'veto', 'lineup'] },
    {
      id: 'veto',
      label: 'Veto',
      sections: ['veto', 'lineup', ...maps, 'notes'],
    },
  ]
}
