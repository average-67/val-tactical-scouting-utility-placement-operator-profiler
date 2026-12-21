import { describe, expect, it } from 'vitest'
import type { BuyShare } from '@/api/generated'
import { biggestGap, moreThanLeague, sideMix } from '@/components/economy/economy-data'

const row = (side: string, buy: string, c: number, l: number, n = 100, ln = 100) =>
  ({ side, buy, rounds: { count: c, total: n }, league: { count: l, total: ln } }) as BuyShare

describe('biggestGap', () => {
  it('picks the buy furthest from the league', () => {
    const mix = [
      row('attacker', 'eco', 30, 28),
      row('attacker', 'half', 25, 19),
      row('defender', 'full', 40, 60),
    ]
    const g = biggestGap(mix)
    expect(g?.buy).toBe('full')
    expect(moreThanLeague(g!)).toBe(false)
  })
  it('ignores small gaps and small samples', () => {
    expect(
      biggestGap([row('attacker', 'eco', 22, 20), row('attacker', 'half', 6, 1, 7)]),
    ).toBeUndefined()
  })
})

it('orders one side eco, half, full', () => {
  const mix = [
    row('attacker', 'full', 1, 1),
    row('defender', 'eco', 1, 1),
    row('attacker', 'eco', 1, 1),
  ]
  expect(sideMix(mix, 'attacker').map((b) => b.buy)).toEqual(['eco', 'full'])
})
