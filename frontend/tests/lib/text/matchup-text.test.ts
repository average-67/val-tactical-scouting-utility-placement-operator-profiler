import { expect, it } from 'vitest'
import { makeRate } from '@/lib/stats/rate'
import { biggestMark, unmatchedNote } from '@/lib/text/matchup-text'

it('gives the biggest mark its x/n', () => {
  expect(biggestMark(makeRate(12, 140, 'rounds'))).toBe('biggest mark: 12/140 rounds')
  expect(biggestMark(undefined)).toBe('no marks yet')
})

it('says how many of the checked spots have no cast near them', () => {
  expect(unmatchedNote(3, 10)).toBe(
    '3/10 of their spots have no attack cast of ours near them (8 or more casts needed).',
  )
  expect(unmatchedNote(0, 10)).toBeUndefined()
})
