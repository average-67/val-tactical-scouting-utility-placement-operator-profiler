import { expect, test } from 'vitest'
import { Side } from '@/api/generated'
import { cellToUv, DEFAULT_GRID, drawnLine, shots } from '@/lib/map/layer'

const rows = [
  { ability: 'trapwire', casts_drawn: 73, casts_total: 110 },
  { ability: 'cyber-cage', casts_drawn: 0, casts_total: 20 },
  { ability: 'haunt', casts_drawn: 4, casts_total: null },
]

test('one ability names it with drawn of total', () => {
  expect(drawnLine(rows, 'trapwire')).toBe('Trapwire: 73 of 110 casts drawn on the map.')
})

test('no ability sums the published totals only', () => {
  expect(drawnLine(rows)).toBe('73 of 130 casts drawn on the map.')
})

test('a hidden total gives no number', () => {
  expect(drawnLine(rows, 'haunt')).toBeUndefined()
  expect(drawnLine([])).toBeUndefined()
})

test('a cell maps to the centre of its square on the 0..1 frame', () => {
  expect(cellToUv(0, 4)).toEqual({ u: 0.125, v: 0.125 })
  expect(cellToUv(6, 4)).toEqual({ u: 0.625, v: 0.375 })
})

test('the grid defaults to the catalog grid', () => {
  expect(cellToUv(0)).toEqual(cellToUv(0, DEFAULT_GRID))
  expect(DEFAULT_GRID).toBe(20)
})

test('a kill line runs from the holder cell centre to the victim cell centre', () => {
  const [s] = shots([{ from_cell: 21, to_cell: 42, side: Side.defender, kills: 3, rounds: 2 }], 20)
  expect(s.from).toEqual({ u: 0.075, v: 0.075 })
  expect(s.to).toEqual({ u: 0.125, v: 0.125 })
  expect(s.id).toBe('21-42-defender')
  expect(shots(undefined, 20)).toEqual([])
})
