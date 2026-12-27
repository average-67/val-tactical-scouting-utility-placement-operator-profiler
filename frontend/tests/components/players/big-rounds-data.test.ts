import { expect, it } from 'vitest'
import type { Player } from '@/api/generated'
import { bigRoundsGrid, columnTops } from '@/components/players/big-rounds-data'

const sh = (count: number, total: number) => ({ count, total })
const player = (name: string, threeK: number, c12: [number, number] | null) =>
  ({
    name,
    agents: [{ agent: 'jett' }],
    big_rounds: {
      multikills: [{ kills: 3, rounds: sh(threeK, 100) }],
      clutches: c12 ? [{ against: 2, won: sh(...c12) }] : [],
      plants: sh(0, 150),
      defuses: sh(5, 150),
    },
  }) as unknown as Player

it('gives shares, leaves what never happened empty and keeps lost clutches', () => {
  const rows = bigRoundsGrid([player('a', 10, [4, 11]), player('b', 5, [0, 9])])
  // columns: 2K 3K 4K 5K | 1v1..1v5 | plants defuses
  expect(rows[0].cells[0]).toBeNull()
  expect(rows[0].cells[1]?.share).toEqual(sh(10, 100))
  expect(rows[0].cells[5]?.share).toEqual(sh(4, 11))
  expect(rows[1].cells[5]?.share).toEqual(sh(0, 9))
  expect(rows[0].cells[9]).toBeNull()
  expect(columnTops(rows).slice(0, 2)).toEqual([1, 10])
})

it('skips players without big rounds', () => {
  expect(bigRoundsGrid([{ name: 'x', agents: [], big_rounds: null } as unknown as Player])).toEqual(
    [],
  )
})
