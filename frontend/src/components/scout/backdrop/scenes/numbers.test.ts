import { expect, it } from 'vitest'
import { glowStep, lit } from './numbers'

it('spells 67 in a 7 x 5 box with an empty middle column', () => {
  const rows = [0, 1, 2, 3, 4].map((row) => [0, 1, 2, 3, 4, 5, 6].map((col) => (lit(col, row) ? '#' : '.')).join(''))
  expect(rows).toEqual(['###.###', '#.....#', '###...#', '#.#..#.', '###..#.'])
})

it('glows in over 150 ms and out over 500 ms, held between 0 and 1', () => {
  expect(glowStep(0, true, 75)).toBeCloseTo(0.5)
  expect(glowStep(0.9, true, 75)).toBe(1)
  expect(glowStep(1, false, 250)).toBeCloseTo(0.5)
  expect(glowStep(0.1, false, 250)).toBe(0)
  expect(glowStep(0.4, false, 0)).toBe(0.4)
})
