import { expect, it } from 'vitest'
import type { MapRecord, SheetMap, VetoStep } from '@/api/generated'
import { sheetCsv } from '@/lib/report/csv'
import { emptyDraft } from '@/lib/report/report-store'
import {
  layoutsOf,
  mapRows,
  metersOf,
  orderOf,
  setupKey,
  vetoRows,
  vetoTiles,
} from '@/lib/report/sheet-rows'

const x = (count: number, total: number) => ({ count, total })
const haven = {
  map: 'haven',
  veto: { bans: x(9, 32), picks: x(4, 32) },
  comp: { comp: ['jett', 'omen'] },
  defaults: [
    {
      cell: 12,
      agent: 'viper',
      ability: 'poison-cloud',
      side: 'defender',
      callout: 'B Site',
      rounds: x(34, 63),
    },
  ],
  operator: { hold: x(30, 172), main_holder: 'OXY' },
  pistol: { rate: x(0, 0) },
  post_plant: { rate: x(62, 76) },
} as unknown as SheetMap

const step = { step: 1, who: 'team', action: 'ban', map: 'summit', shown: [], rate: x(3, 32) }
const ban = step as unknown as VetoStep
const decider = { ...step, step: 2, who: 'both', action: 'decider', map: 'lotus' } as VetoStep
const records = [{ map: 'haven', maps: x(10, 23) }] as unknown as MapRecord[]

const known = {
  'map:haven': { title: 'Haven', rows: mapRows(haven) },
  veto: {
    title: 'Map veto',
    rows: vetoRows(
      vetoTiles({
        maps: [haven],
        records,
        order: orderOf([ban, decider], { team: 'C9' }),
        tag: 'C9',
      }),
    ),
  },
}

it('puts the likely steps first, then the maps of the pool they want and avoid', () => {
  const map = (name: string, picks: number, bans: number) =>
    ({ map: name, veto: { picks: x(picks, 32), bans: x(bans, 32) } }) as unknown as SheetMap
  const maps = [map('a', 6, 4), map('b', 7, 1), haven, map('c', 1, 12), map('summit', 1, 4)]
  const tiles = vetoTiles({ maps, order: orderOf([ban], { team: 'C9' }), tag: 'C9' }, [
    'a',
    'b',
    'haven',
    'summit',
  ])
  expect(tiles.map((t) => [t.map, t.label])).toEqual([
    ['summit', '1 C9 ban'],
    ['b', 'C9 want'],
    ['a', 'C9 want'],
    ['haven', 'C9 avoid'],
  ])
})

it('leaves out a bar without rounds', () => {
  expect(metersOf(haven).map((m) => m.k)).toEqual(['operator', 'plant'])
})

it('writes every number of the sheet with its sample', () => {
  const lines = sheetCsv(emptyDraft(), ['veto', 'map:haven'], known).split('\r\n')
  expect(lines.slice(1, 7)).toEqual([
    'Map veto,Summit,1 C9 ban,,,',
    'Map veto,Lotus,Decider,,,',
    'Map veto,Haven,C9 avoid,,,',
    'Map veto,Haven,Picked,4,32,4/32 series',
    'Map veto,Haven,Banned,9,32,9/32 series',
    'Map veto,Haven,Won,10,23,10/23 maps',
  ])
  expect(lines).toContain('Haven,Agents,"Jett, Omen",,,')
  expect(lines.some((l) => /^Haven,B Site,"Viper, .*",34,63,34\/63 rounds$/.test(l))).toBe(true)
  expect(lines).toContain('Haven,"Operator, OXY",,30,172,30/172 rounds')
})

it("uses the coach's texts and leaves out what was taken off", () => {
  const key = setupKey(haven.defaults[0])
  const csv = sheetCsv(
    {
      ...emptyDraft(),
      text: { [`map:haven/place:${key}`]: 'Default smoke' },
      off: { 'map:haven': ['plant'] },
    },
    ['map:haven'],
    known,
  )
  expect(csv).toContain('Haven,Default smoke')
  expect(csv).not.toContain('Won after planting')
})

it('one page holds the keys, the veto and the agents', () => {
  const [, page, veto] = layoutsOf(['keys', 'lineup', 'veto', 'map:a', 'map:b', 'map:c'])
  expect(page.sections).toEqual(['keys', 'veto', 'lineup'])
  expect(veto.sections).toEqual(['veto', 'lineup', 'map:a', 'map:b', 'map:c', 'notes'])
})

it('lists the tiles as the coach dragged them, each list on its own', () => {
  const order = { 'map:haven': ['plant', 'operator'] }
  const lines = sheetCsv({ ...emptyDraft(), order }, ['map:haven'], known).split('\r\n')
  expect(lines.slice(1, -1).map((l) => l.split(',')[1])).toEqual([
    'Agents',
    'B Site',
    'Won after planting',
    '"Operator',
  ])
})
