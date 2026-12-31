import { expect, it } from 'vitest'
import type { SheetMap } from '@/api/generated'
import { sheetCsv } from '@/lib/report/csv'
import { emptyDraft } from '@/lib/report/report-store'
import {
  layoutsOf,
  mapRows,
  metersOf,
  setupKey,
  tendencyRows,
  vetoRows,
} from '@/lib/report/sheet-rows'

const x = (count: number, total: number) => ({ count, total })
const haven = {
  map: 'haven',
  veto: { bans: x(9, 32) },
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

const known = {
  'map:haven': { title: 'Haven', rows: mapRows(haven) },
  veto: { title: 'Map bans', rows: vetoRows([haven]) },
}

it('leaves out a bar without rounds', () => {
  expect(metersOf(haven).map((m) => m.k)).toEqual(['operator', 'plant'])
})

it('writes every number of the sheet with its sample', () => {
  const lines = sheetCsv(emptyDraft(), ['veto', 'map:haven'], known).split('\r\n')
  expect(lines).toContain('Map bans,Haven,,9,32,9/32 series')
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

it('writes the main calls with their label', () => {
  const rows = tendencyRows([
    { label: 'C9 ban most', name: 'Ascent', rate: x(12, 32), unit: 'series' },
  ])
  expect(sheetCsv(emptyDraft(), ['t'], { t: { title: 'Main calls', rows } })).toContain(
    'Main calls,Ascent,C9 ban most,12,32,12/32 series',
  )
})

it('one page holds the main calls and the two fullest maps', () => {
  const [, page, veto] = layoutsOf(['tendencies', 'veto', 'map:a', 'map:b', 'map:c'])
  expect(page.sections).toEqual(['tendencies', 'map:a', 'map:b'])
  expect(veto.sections).toEqual(['veto', 'map:a', 'map:b', 'map:c'])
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
