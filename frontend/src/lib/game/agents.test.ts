import { expect, it } from 'vitest'
import { matchesAgent } from './agents'

it('matches any picked agent, ignoring case and punctuation, and everything when none is picked', () => {
  expect(matchesAgent('kay/o', [])).toBe(true)
  expect(matchesAgent('kay/o', ['KAYO', 'sova'])).toBe(true)
  expect(matchesAgent('jett', ['sova'])).toBe(false)
})
