import { expect, it } from 'vitest'
import { lit } from '@/components/app/backdrop/scenes/numbers'

it('spells 67 in a 7 x 5 box with an empty middle column', () => {
  const rows = [0, 1, 2, 3, 4].map((row) =>
    [0, 1, 2, 3, 4, 5, 6].map((col) => (lit(col, row) ? '#' : '.')).join(''),
  )
  expect(rows).toEqual(['###.###', '#.....#', '###...#', '#.#..#.', '###..#.'])
})
