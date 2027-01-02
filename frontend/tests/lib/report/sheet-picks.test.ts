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

test('the defence spot to avoid has a name and is not a spawn', () => {
  const spot = (callout: string | null, x: number, side = 'defender') => ({
    callout,
    side,
    rounds: rate(x, 10),
  })
  const defaults = [spot('Defender spawn', 10), spot(null, 9), spot('B Main', 7)]
  const attack = [spot('A Lobby', 9, 'attacker')]
  const maps = [map('a', { defaults: attack }), map('b', { defaults })]
  expect(sheetPicks(maps).defence).toMatchObject({ map: 'b', callout: 'B Main' })
  expect(sheetPicks([maps[0]]).defence).toBeUndefined()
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
