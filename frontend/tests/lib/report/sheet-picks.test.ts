import { expect, test } from 'vitest'
import type { MapLayer, SheetMap, Share } from '@/api/generated'
import { operatorSpot, sheetPicks } from '@/lib/report/sheet-picks'

const rate = (count: number, total: number): Share => ({ count, total })

const map = (name: string, more: Record<string, unknown> = {}) =>
  ({
    map: name,
    comp: null,
    counters: [],
    defaults: [],
    operator: { hold: null, main_holder: null },
    pistol: { rate: rate(0, 0) },
    post_plant: { rate: rate(0, 0) },
    veto: null,
    ...more,
  }) as unknown as SheetMap

test('likeliest ban needs a solid rate with at least two bans, most bans first', () => {
  const maps = [
    map('a', { veto: { bans: rate(1, 10), picks: rate(0, 10) } }),
    map('b', { veto: { bans: rate(3, 10), picks: rate(0, 10) } }),
    map('c', { veto: { bans: rate(5, 10), picks: rate(0, 10) } }),
  ]
  expect(sheetPicks(maps).likelyBan?.map).toBe('c')
  expect(sheetPicks([maps[0]]).likelyBan).toBeUndefined()
})

test('best post-plant and pistol are the highest solid percent', () => {
  const maps = [
    map('a', { post_plant: { rate: rate(6, 10) }, pistol: { rate: rate(2, 10) } }),
    map('b', { post_plant: { rate: rate(8, 10) }, pistol: { rate: rate(1, 7) } }),
  ]
  const picks = sheetPicks(maps)
  expect(picks.bestPlant?.map).toBe('b')
  expect(picks.bestPistol?.map).toBe('a')
})

test('top setup is the highest solid share', () => {
  const setup = (x: number) => ({
    cell: 1,
    ability: 'x',
    side: 'attacker',
    agent: 'jett',
    rounds: rate(x, 10),
  })
  const maps = [map('a', { defaults: [setup(5)] }), map('b', { defaults: [setup(7), setup(6)] })]
  const top = sheetPicks(maps).top
  expect(top?.map).toBe('b')
  expect(top?.rounds.count).toBe(7)
})

test('counters need a clear-with list and a solid hit', () => {
  const counter = (clear: string[], hit: Share) => ({ ability: 'a', clear_with: clear, hit })
  const maps = [
    map('a', { counters: [counter([], rate(5, 10)), counter(['x'], rate(1, 2))] }),
    map('b', { counters: [counter(['x'], rate(5, 10))] }),
  ]
  expect(sheetPicks(maps).hit?.map).toBe('b')
})

test('operatorSpot sums counts per cell and picks the busiest', () => {
  const layer = {
    columns: ['cell', 'count'],
    rows: [
      [3, 1],
      [4, 2],
      [3, 2],
    ],
    grid: 10,
  } as unknown as MapLayer
  expect(operatorSpot(layer)).toEqual({ u: 0.35, v: 0.05 })
  expect(operatorSpot(undefined)).toBeUndefined()
})
