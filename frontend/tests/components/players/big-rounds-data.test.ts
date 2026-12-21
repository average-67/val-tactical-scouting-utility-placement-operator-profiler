import { expect, it } from 'vitest'
import type { Player } from '@/api/generated'
import { bigRoundsGrid } from '@/components/players/big-rounds-data'

const sh = (count: number, total: number) => ({ count, total })
const player = (name: string, threeK: number, c12: [number, number] | null) =>
  ({
    name,
    agents: [{ agent: 'jett' }],
    big_rounds: {
      multikills: [{ kills: 3, rounds: sh(threeK, 300) }],
      clutches: c12 ? [{ against: 2, won: sh(...c12) }] : [],
      plants: sh(0, 150),
      defuses: sh(5, 150),
    },
  }) as unknown as Player

it('builds counts, scales rates to the column top and leaves empty cells null', () => {
  const [a, b] = bigRoundsGrid([player('a', 10, [4, 11]), player('b', 5, null)])
  // columns: 2K 3K 4K 5K | 1v1..1v5 | plants defuses
  expect(a.cells[0]).toBeNull()
  expect(a.cells[1]).toMatchObject({ text: '10', strength: 1 })
  expect(b.cells[1]?.strength).toBeCloseTo(0.5)
  expect(a.cells[5]).toMatchObject({ text: '4/11' })
  expect(a.cells[5]?.tip).toContain('4 of 11')
  expect(b.cells[5]).toBeNull()
  expect(a.cells[9]).toBeNull() // no plants
  expect(a.cells[10]?.text).toBe('5')
})

it('skips players without big rounds', () => {
  expect(bigRoundsGrid([{ name: 'x', agents: [], big_rounds: null } as unknown as Player])).toEqual(
    [],
  )
})
