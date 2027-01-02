import type { MapRecord, OperatorTimingOut, SheetMap } from '@/api/generated'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import type { Key } from '@/lib/report/key'
import type { SheetPicks } from '@/lib/report/sheet-picks'
import { mostBanned } from '@/lib/report/sheet-rows'
import { rankOf, solid } from '@/lib/stats/shapes'
import { capitalise, mapTitle } from '@/lib/text/format'

type At = { u: number; v: number; count: number }

export type PlanKey = Key & {
  map: string
  then?: string
  agent?: string
  ability?: string
  at?: At[]
}

function mapKey(maps: SheetMap[], records: MapRecord[]): PlanKey[] {
  const pool = maps.map((m) => m.map)
  const ranked = records
    .filter((r) => pool.includes(r.map) && solid(r.maps))
    .toSorted((a, b) => rankOf(b.maps) - rankOf(a.maps))
  const best = ranked[0]
  const gone = mostBanned(maps)[0]?.map
  const worst = ranked.filter((r) => r.map !== gone).at(-1)
  if (!best || !worst || best === worst) return []
  return [
    {
      k: 'key:map',
      verb: 'Ban',
      title: mapTitle(best.map),
      counts: 'They win there',
      why: 'Their best map: they won this many of the maps played there.',
      share: best.maps,
      unit: 'maps',
      map: best.map,
      then: worst.map,
      next: { note: 'Pick', title: mapTitle(worst.map), share: worst.maps },
    },
  ]
}

function operatorKey({ operator: held }: SheetPicks, timing?: OperatorTimingOut): PlanKey[] {
  if (!held) return []
  const early = timing?.windows.find((w) => w.cells[0]?.callout)
  const place = early?.cells[0]?.callout
  const who = held.operator.main_holder
  return [
    {
      k: 'key:operator',
      verb: 'Smoke',
      title: place ? `${place}, ${mapTitle(held.map)}` : mapTitle(held.map),
      counts: `${who ?? 'They'} with the Operator`,
      why: 'They hold an Operator this often there, more than on any other map. The marks are where it stands first on defence.',
      share: held.hold,
      unit: 'rounds',
      map: held.map,
      at: early?.cells.map((c) => ({
        ...cellToUv(c.cell, timing!.layer.grid),
        count: c.rounds.count,
      })),
      ...(early && {
        next: { note: 'Most there', title: `${early.start_s} to ${early.end_s} s` },
      }),
    },
  ]
}

const utilityKey = ({ defence: d }: SheetPicks): PlanKey[] =>
  d
    ? [
        {
          k: 'key:utility',
          verb: 'Avoid',
          title: `${d.callout}, ${mapTitle(d.map)}`,
          counts: 'Defence rounds',
          why: `${capitalise(d.agent)}'s ${abilityTitle(d.ability).toLowerCase()} is there in this many of the defence rounds ${capitalise(d.agent)} plays.`,
          share: d.rounds,
          unit: 'rounds',
          map: d.map,
          agent: d.agent,
          ability: d.ability,
          at: [{ ...cellToUv(d.cell), count: d.rounds.count }],
          next: { note: capitalise(d.agent), title: abilityTitle(d.ability) },
        },
      ]
    : []

type Found = {
  maps: SheetMap[]
  picks: SheetPicks
  records?: MapRecord[]
  timing?: OperatorTimingOut
}

export const planKeys = ({ maps, picks, records = [], timing }: Found): PlanKey[] => [
  ...mapKey(maps, records),
  ...operatorKey(picks, timing),
  ...utilityKey(picks),
]
