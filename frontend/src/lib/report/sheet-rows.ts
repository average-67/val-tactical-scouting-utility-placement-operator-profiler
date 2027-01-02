import type { Player, SheetMap, Share } from '@/api/generated'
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

export const vetoRows = (maps: SheetMap[]): BlockRow[] =>
  mostBanned(maps).flatMap((m) =>
    live(m.veto?.bans)
      ? [{ keys: [`veto:${m.map}`], item: mapTitle(m.map), share: m.veto?.bans, unit: 'series' }]
      : [],
  )

export const lineupRows = (lineup: Player[]): BlockRow[] =>
  lineup.map((p) => ({
    keys: [`player:${p.name}`],
    item: p.name,
    detail: p.agents[0] && capitalise(p.agents[0].agent),
    share: p.agents[0]?.games,
    unit: 'maps',
  }))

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
    { id: 'page', label: 'One page', sections: ['keys', 'lineup', 'notes'] },
    {
      id: 'veto',
      label: 'Veto',
      sections: ['veto', ...maps, 'notes'],
      size: Object.fromEntries(maps.map((id) => [id, 2])),
    },
  ]
}
