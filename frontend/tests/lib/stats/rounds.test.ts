import { expect, it } from 'vitest'
import type { HistoryRound } from '@/api/generated'
import { roundShares } from '@/lib/stats/rounds'

const round = (number: number, winner: string) => ({ number, winner }) as HistoryRound

it('counts won and played maps for each round number and leaves out overtime', () => {
  const out = roundShares([
    { rounds: [round(1, 'team'), round(13, 'opponent'), round(25, 'team')] },
    { rounds: [round(1, 'opponent')] },
  ])
  expect(out).toHaveLength(24)
  expect(out[0]).toEqual({ count: 1, total: 2 })
  expect(out[12]).toEqual({ count: 0, total: 1 })
  expect(out[23]).toEqual({ count: 0, total: 0 })
})
