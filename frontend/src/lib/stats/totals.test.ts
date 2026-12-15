import { expect, it } from 'vitest'
import { makeRate } from '@/lib/stats/rate'
import { publishedTotals, roundsFact } from './totals'

const hidden = { ...makeRate(0, 0, 'rounds'), hidden: true }

it('marks the total hidden when every row is hidden', () => {
  const t = publishedTotals([{ map: 'ascent', maps: hidden, rounds: hidden }], 0)
  expect(t.rounds.rate.hidden).toBe(true)
})

it('does not print a zero for hidden rounds', () => {
  expect(
    roundsFact(publishedTotals([{ map: 'ascent', maps: hidden, rounds: hidden }], 0).rounds.rate),
  ).toBe('too few rounds to publish')
  expect(roundsFact(makeRate(30, 90, 'rounds'))).toBe('90 rounds')
})
