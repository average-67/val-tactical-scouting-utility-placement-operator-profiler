import { expect, it } from 'vitest'
import { makeRate } from '@/lib/stats/rate'
import { publishedTotals, roundsFact, strongestMap } from '@/lib/stats/totals'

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

it('labels each total by its own hidden rows', () => {
  const t = publishedTotals(
    [
      { map: 'ascent', maps: makeRate(9, 10, 'maps'), rounds: makeRate(60, 100, 'rounds') },
      { map: 'bind', maps: makeRate(5, 10, 'maps'), rounds: hidden },
    ],
    20,
  )
  expect(t.maps.suffix).toBe('')
  expect(t.rounds.suffix).toBe(' (published only)')
})

it('keeps the left-out note on a thin total', () => {
  const t = publishedTotals(
    [
      { map: 'ascent', maps: makeRate(2, 4, 'maps'), rounds: makeRate(2, 4, 'rounds') },
      { map: 'bind', maps: { ...makeRate(0, 0, 'maps'), hidden: true }, rounds: makeRate(2, 4, 'rounds') },
    ],
    8,
  )
  expect(t.maps.rate.thin).toBe(true)
  expect(t.maps.note).toMatch(/^Left out: Bind/)
})

it('names the strongest map only when it wins 55% of enough rounds', () => {
  const row = (map: string, x: number, n: number) => ({
    map,
    maps: makeRate(1, 2, 'maps'),
    rounds: makeRate(x, n, 'rounds'),
  })
  expect(strongestMap([row('bind', 60, 100), row('lotus', 62, 106)])?.map).toBe('bind')
  expect(strongestMap([row('bind', 50, 100), row('lotus', 5, 6)])).toBeUndefined()
})
