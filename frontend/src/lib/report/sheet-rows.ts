import type { SheetMap, Share } from '@/api/generated'
import type { BlockRow } from '@/lib/report/csv'
import type { ReadyLayout } from '@/lib/report/layouts'
import { abilityTitle } from '@/lib/map/layer'
import { LABEL } from '@/lib/stats/habits'
import { live } from '@/lib/stats/shapes'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'

export const setupKey = (d: SheetMap['defaults'][number]) =>
  `${d.cell}${d.agent}${d.ability}${d.side}`

export type MeterRow = { k: string; label: string; share: Share }

/** The three bars under a map, without the ones that have no rounds. */
export const metersOf = (m: SheetMap): MeterRow[] =>
  [
    {
      k: 'operator',
      label: m.operator.main_holder
        ? `Rounds with the Operator, ${m.operator.main_holder}`
        : 'Rounds with the Operator',
      share: m.operator.hold,
    },
    { k: 'pistol', label: LABEL.pistol, share: m.pistol.rate },
    { k: 'plant', label: LABEL.post_plant, share: m.post_plant.rate },
  ].flatMap((x) => (live(x.share) ? [{ ...x, share: x.share }] : []))

type Call = { label: string; name: string; sub?: unknown; rate: BlockRow['share']; unit?: string }

export const tendencyRows = (items: Call[]): BlockRow[] =>
  items.map((t) => {
    const k = t.label + t.name
    return {
      keys: [k],
      item: t.name,
      detail: [
        { k: `${k}:label`, text: t.label },
        { k: `${k}:sub`, text: typeof t.sub === 'string' ? t.sub : undefined },
      ],
      share: t.rate,
      unit: t.unit ?? 'rounds',
    }
  })

export const vetoRows = (maps: SheetMap[]): BlockRow[] =>
  maps.flatMap((m) =>
    live(m.veto?.bans)
      ? [{ keys: [`veto:${m.map}`], item: mapTitle(m.map), share: m.veto?.bans, unit: 'series' }]
      : [],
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
    item: x.label,
    itemKey: `label:${x.k}`,
    share: x.share,
    unit: 'rounds',
  })),
]

/** The maps come with the ones that have the most to show first. */
export const layoutsOf = (ids: string[]): ReadyLayout[] => {
  const maps = ids.filter((id) => id.startsWith('map:'))
  return [
    { id: 'full', label: 'Full report' },
    { id: 'page', label: 'One page', sections: ['tendencies', ...maps.slice(0, 2)] },
    {
      id: 'veto',
      label: 'Veto',
      sections: ['veto', ...maps],
      size: Object.fromEntries(maps.map((id) => [id, 2])),
    },
  ]
}
