import { expect, it } from 'vitest'
import { mapTotals, roundsFact, strongestMap } from '@/lib/stats/totals'

const share = (count: number, total: number) => ({ count, total })

it('adds the map and round shares of every row', () => {
  const t = mapTotals([
    { maps: share(9, 10), rounds: share(60, 100) },
    { maps: share(5, 10), rounds: share(30, 90) },
  ])
  expect(t.maps).toEqual(share(14, 20))
  expect(t.rounds).toEqual(share(90, 190))
})

it('prints the round count only', () => {
  expect(roundsFact(share(30, 90))).toBe('90 rounds')
})

it('names the strongest map only when it wins 55% of enough rounds', () => {
  const row = (map: string, count: number, total: number) => ({
    map,
    maps: share(1, 2),
    detail: 2,
    rounds: share(count, total),
  })
  expect(strongestMap([row('bind', 60, 100), row('lotus', 62, 106)])?.map).toBe('bind')
  expect(strongestMap([row('bind', 50, 100), row('lotus', 5, 6)])).toBeUndefined()
})
