import { expect, test } from 'vitest'
import { drawnLine, shots } from '@/lib/map/layer'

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

test('a kill line runs from the holder cell centre to the victim cell centre', () => {
  const [s] = shots([{ from_cell: 21, to_cell: 42, side: 'defender', kills: 3, rounds: 2 }], 20)
  expect(s.from).toEqual([0.075, 0.075])
  expect(s.to).toEqual([0.125, 0.125])
  expect(s.id).toBe('21-42-defender')
  expect(shots(undefined, 20)).toEqual([])
})
