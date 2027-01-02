import type { MapRecord, OperatorTimingOut, SheetMap } from '@/api/generated'
import { abilityTitle } from '@/lib/map/layer'
import type { Key } from '@/lib/report/key'
import type { SheetPicks } from '@/lib/report/sheet-picks'
import { mostBanned } from '@/lib/report/sheet-rows'
import { rankOf, shareText, solid } from '@/lib/stats/shapes'
import { capitalise, mapTitle } from '@/lib/text/format'

export type PlanKey = Key & { map: string; ability?: string; operator?: boolean }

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
      title: `Ban ${mapTitle(best.map)}`,
      why: 'Their best map: they won this many of the maps played there.',
      plan: `Bring them to ${mapTitle(worst.map)}: they won ${shareText(worst.maps, 'maps')}.`,
      share: best.maps,
      unit: 'maps',
      map: best.map,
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
      title: `Stop ${who ? `${who}'s` : 'their'} Operator on ${mapTitle(held.map)}`,
      why: 'They hold one this often there, more than on any other map.',
      plan: place
        ? `Smoke or flash ${place} first: on defence it stands there most at ${early.start_s} to ${early.end_s} s.`
        : 'Smoke or flash before anyone peeks.',
      share: held.hold,
      unit: 'rounds',
      map: held.map,
      operator: true,
    },
  ]
}

const utilityKey = ({ defence: d }: SheetPicks): PlanKey[] =>
  d
    ? [
        {
          k: 'key:utility',
          title: `Avoid ${d.callout} on ${mapTitle(d.map)}`,
          why: `${capitalise(d.agent)}'s ${abilityTitle(d.ability).toLowerCase()} is there in this many of the defence rounds ${capitalise(d.agent)} plays.`,
          plan: 'Have an attack ready that does not go through it.',
          share: d.rounds,
          unit: 'rounds',
          map: d.map,
          ability: d.ability,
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
