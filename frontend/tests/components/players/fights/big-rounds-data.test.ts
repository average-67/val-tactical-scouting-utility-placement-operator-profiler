import { expect, it } from 'vitest'
import { totalsOf } from '../../../helpers/totals'
import type { Player } from '@/api/generated'
import { bigRoundsGrid } from '@/components/players/fights/big-rounds-data'

const sh = (count: number, total: number) => ({ count, total })
const player = (name: string, threeK: number, c12: [number, number] | null) =>
  ({
    name,
    agents: [{ agent: 'jett' }],
    totals: totalsOf({
      multikills: [{ kills: 3, rounds: sh(threeK, 100) }],
      plants: sh(0, 150),
      defuses: sh(5, 150),
    }),
    clutches: c12 ? [{ against: 2, won: sh(...c12) }] : [],
  }) as unknown as Player

it('gives shares, leaves what never happened empty and keeps lost clutches', () => {
  const rows = bigRoundsGrid([player('a', 10, [4, 11]), player('b', 5, [0, 9])])
  expect(rows[0].cells[0]).toBeNull()
  expect(rows[0].cells[1]?.share).toEqual(sh(10, 100))
  expect(rows[0].cells[5]?.share).toEqual(sh(4, 11))
  expect(rows[1].cells[5]?.share).toEqual(sh(0, 9))
  expect(rows[0].cells[9]).toBeNull()
})

it('keeps a player without clutches, whose matches have no round detail', () => {
  const [row] = bigRoundsGrid([player('x', 7, null)])
  expect(row.cells[1]?.share).toEqual(sh(7, 100))
  expect(row.cells.slice(4, 9)).toEqual([null, null, null, null, null])
})
