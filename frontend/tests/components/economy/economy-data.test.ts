import { describe, expect, it } from 'vitest'
import type { BuyShare, BuyStyle, BuyVs } from '@/api/generated'
import {
  biggestGap,
  buyGrid,
  moreThanLeague,
  sideMix,
  styleEnds,
  vsTint,
} from '@/components/economy/economy-data'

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

describe('buyGrid, vsTint, styleEnds', () => {
  const vs = (buy: string, against: string, c: number, n: number, lc: number, ln: number) =>
    ({ buy, against, won: { count: c, total: n }, league: { count: lc, total: ln } }) as BuyVs
  it('puts each pair in its place', () => {
    const g = buyGrid([vs('half', 'full', 31, 150, 31, 100)])
    expect(g[1][2]?.won.count).toBe(31)
    expect(g[0][0]).toBeUndefined()
  })
  it('tints by the gap to the league', () => {
    expect(vsTint(vs('half', 'full', 31, 150, 31, 100))).toMatchObject({
      tone: 'negative',
      diff: -10,
    })
    expect(vsTint(vs('full', 'full', 60, 100, 50, 100))).toMatchObject({
      tone: 'positive',
      diff: 10,
    })
    expect(vsTint(vs('full', 'full', 0, 0, 5, 10))).toBeNull()
  })
  it('finds the best and the worst against the league', () => {
    const s = (buy: string, fk: number, lfk: number) =>
      ({
        buy,
        won: { count: 50, total: 100 },
        league_won: { count: 50, total: 100 },
        first_kill: { count: fk, total: 249 },
        league_first_kill: { count: lfk, total: 1000 },
        early_plant: { count: 0, total: 0 },
        league_early_plant: { count: 0, total: 0 },
        operator: { count: 10, total: 100 },
        league_operator: { count: 10, total: 100 },
      }) as BuyStyle
    expect(styleEnds([s('half', 70, 210), s('full', 25, 210)])).toMatchObject({
      best: { buy: 'half', key: 'first_kill' },
      worst: { buy: 'full', key: 'first_kill' },
    })
    expect(styleEnds([s('half', 100, 400)])).toEqual({})
  })
})
