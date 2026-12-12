import { expect, it } from 'vitest'
import { lit, type Mark, nearness } from './numbers'

it('lights a mark fully under the pointer and fades it to nothing at the reach', () => {
  const m: Mark = { x: 100, y: 50, pixel: 4, speed: 10 }
  expect(nearness(m, 110, 60)).toBe(1)
  expect(nearness(m, 128, 70)).toBe(1)
  expect(nearness(m, 128 + 70, 60)).toBeGreaterThan(0)
  expect(nearness(m, 128 + 70, 60)).toBeLessThan(1)
  expect(nearness(m, 128 + 140, 60)).toBe(0)
  expect(nearness(m, 110, 70 + 200)).toBe(0)
})

it('spells 67 in a 7 x 5 box with an empty middle column', () => {
  const rows = [0, 1, 2, 3, 4].map((row) => [0, 1, 2, 3, 4, 5, 6].map((col) => (lit(col, row) ? '#' : '.')).join(''))
  expect(rows).toEqual(['###.###', '#.....#', '###...#', '#.#..#.', '###..#.'])
})
