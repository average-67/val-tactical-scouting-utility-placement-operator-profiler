import { expect, it } from 'vitest'
import type { HistorySeries } from '@/api/generated'
import { sideTrend } from '@/lib/stats/map-trend'

const round = (side: string, winner: string) => ({ side, winner })

it('counts the rounds of each side on the chosen map only', () => {
  const matches = [
    {
      event: 'Masters',
      games: [
        {
          map: 'split',
          rounds: [
            round('attacker', 'team'),
            round('attacker', 'opponent'),
            round('defender', 'team'),
          ],
        },
        { map: 'lotus', rounds: [round('attacker', 'team')] },
      ],
    },
  ] as unknown as HistorySeries[]
  const { attack, defence } = sideTrend(matches, 'split')
  expect(attack.share).toEqual({ count: 1, total: 2 })
  expect(defence.share).toEqual({ count: 1, total: 1 })
})
