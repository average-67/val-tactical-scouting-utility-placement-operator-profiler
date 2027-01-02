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

export type OrderStep = { k: string; label: string; map: string; ban: boolean; share?: Share }

export const orderOf = (order: VetoStep[], { team, opponent = 'They' }: Tags): OrderStep[] =>
  order.map(({ step, who, action, map, rate }) => ({
    k: `step:${step}`,
    label: who === 'both' ? 'Decider' : `${who === 'team' ? team : opponent} ${action}`,
    map,
    ban: action === 'ban',
    ...(who !== 'both' && live(rate) && { share: rate }),
  }))

export type Wish = { map: string; ban: boolean; picks: Share; bans: Share; won?: Share }

export function wishesOf(maps: SheetMap[], records: MapRecord[] = []) {
  const all: Wish[] = maps.flatMap(({ map, veto }) =>
    veto && live(veto.bans)
      ? [
          {
            map,
            ban: veto.bans.count > veto.picks.count,
            picks: veto.picks,
            bans: veto.bans,
            won: records.find((r) => r.map === map && live(r.maps))?.maps,
          },
        ]
      : [],
  )
  const gap = (w: Wish) => Math.abs(w.picks.count - w.bans.count)
  const sorted = all.toSorted((a, b) => gap(b) - gap(a))
  return { wants: sorted.filter((w) => !w.ban), avoids: sorted.filter((w) => w.ban) }
}

export const vetoRows = (order: OrderStep[], wishes: ReturnType<typeof wishesOf>): BlockRow[] => [
  ...order.map((s) => ({
    keys: [s.k],
    list: 'order',
    item: mapTitle(s.map),
    itemKey: `${s.k}:name`,
    detail: [{ k: `${s.k}:label`, text: s.label }],
    share: s.share,
    unit: 'series',
  })),
  ...[...wishes.wants, ...wishes.avoids].flatMap((w) =>
    (
      [
        ['Picked', w.picks, 'series'],
        ['Banned', w.bans, 'series'],
        ['Won', w.won, 'maps'],
      ] as const
    ).flatMap(([detail, share, unit]) =>
      share
        ? [{ keys: [`veto:${w.map}`], list: 'wishes', item: mapTitle(w.map), detail, share, unit }]
        : [],
    ),
  ),
]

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
    { id: 'page', label: 'One page', sections: ['keys', 'lineup', 'notes'] },
    {
      id: 'veto',
      label: 'Veto',
      sections: ['veto', 'lineup', ...maps, 'notes'],
    },
  ]
}
