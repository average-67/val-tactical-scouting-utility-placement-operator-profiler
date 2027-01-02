import { expect, it } from 'vitest'
import type { MapRecord, OperatorTimingOut, SheetMap } from '@/api/generated'
import { planKeys } from '@/lib/report/keys'
import { sheetPicks } from '@/lib/report/sheet-picks'

const rate = (count: number, total: number) => ({ count, total })

const map = (name: string, more: object = {}) =>
  ({
    map: name,
    counters: [],
    defaults: [],
    operator: { hold: null, main_holder: null },
    veto: null,
    ...more,
  }) as unknown as SheetMap

const record = (name: string, won: number, played: number) =>
  ({ map: name, maps: rate(won, played) }) as unknown as MapRecord

const keysOf = (maps: SheetMap[], records: MapRecord[] = [], timing?: OperatorTimingOut) =>
  planKeys({ maps, picks: sheetPicks(maps), records, timing })

it('bans their best map and steers to their worst one that they do not ban themselves', () => {
  const maps = [
    map('split'),
    map('lotus'),
    map('ascent'),
    map('sunset', { veto: { bans: rate(12, 32) } }),
  ]
  const records = [
    record('split', 15, 20),
    record('lotus', 5, 10),
    record('ascent', 7, 18),
    record('sunset', 2, 10),
    record('pearl', 9, 9),
    record('haven', 1, 1),
  ]
  const [key] = keysOf(maps, records)
  expect(key).toMatchObject({ verb: 'Ban', title: 'Split', share: rate(15, 20), unit: 'maps' })
  expect(key!.next).toEqual({ note: 'Pick', title: 'Ascent', share: rate(7, 18) })
})

it('names the holder, the map and the place of the Operator', () => {
  const maps = [map('ascent', { operator: { hold: rate(20, 80), main_holder: 'OXY' } })]
  const timing = {
    layer: { grid: 72 },
    windows: [
      { start_s: 0, end_s: 20, cells: [{ cell: 0, callout: 'B Site', rounds: rate(5, 9) }] },
    ],
  } as unknown as OperatorTimingOut
  const [key] = keysOf(maps, [], timing)
  expect(key).toMatchObject({
    title: 'B Site, Ascent',
    counts: 'OXY with the Operator',
    next: { note: 'Most there', title: '0 to 20 s' },
  })
  expect(key!.at).toHaveLength(1)
  expect(keysOf(maps)[0]).toMatchObject({ title: 'Ascent', at: undefined })
})

it('names the place their most repeated defence utility holds', () => {
  const spot = {
    cell: 0,
    callout: 'B Main',
    side: 'defender',
    agent: 'viper',
    ability: 'toxic-screen',
    rounds: rate(70, 71),
  }
  const [key] = keysOf([map('lotus', { defaults: [spot] })])
  expect(key).toMatchObject({ title: 'B Main, Lotus', share: rate(70, 71) })
  expect(key!.why).toContain("Viper's toxic screen")
  expect(keysOf([map('lotus')])).toEqual([])
})
