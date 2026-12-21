import { expect, it } from 'vitest'
import { biggestMark, unmatchedNote } from '@/lib/text/matchup-text'

it('gives the biggest mark its x/n', () => {
  expect(biggestMark({ count: 12, total: 140 })).toBe('biggest mark: 12 of 140 rounds')
  expect(biggestMark(undefined)).toBe('no marks yet')
})

it('says how many of the checked spots have no cast near them', () => {
  expect(unmatchedNote(3, 10)).toBe(
    '3 of their 10 spots have no attack cast of ours near them (8 or more casts needed).',
  )
  expect(unmatchedNote(0, 10)).toBeUndefined()
})
