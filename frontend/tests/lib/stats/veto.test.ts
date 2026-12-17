import { describe, expect, it } from 'vitest'
import { makeRate } from '@/lib/stats/rate'
import { protectLead, protectVerdict, stepLabel } from '@/lib/stats/veto'

const rate = (x: number, n: number, low: number, high: number) => ({
  ...makeRate(x, n, 'series'),
  low,
  high,
})

describe('protectVerdict', () => {
  it('gives no verdict on a thin count', () => {
    expect(protectVerdict({ rate: makeRate(1, 7, 'series'), league: rate(14, 65, 0.1, 0.3) })).toBe(
      'open',
    )
  })
  it('says more when the interval clears the league', () => {
    expect(protectVerdict({ rate: rate(9, 10, 0.6, 0.98), league: rate(13, 63, 0.12, 0.32) })).toBe(
      'more',
    )
  })
  it('says same when the intervals overlap', () => {
    expect(protectVerdict({ rate: rate(2, 8, 0.07, 0.59), league: rate(13, 63, 0.12, 0.32) })).toBe(
      'same',
    )
  })
})

describe('protectLead', () => {
  const title = (m: string) => m
  it('names the maps expected banned', () => {
    expect(protectLead([{ map: 'lotus', verdict: 'more' }], title)).toBe(
      'Expect lotus to be banned first.',
    )
  })
  it('admits a thin sample', () => {
    expect(protectLead([{ map: 'lotus', verdict: 'open' }], title)).toContain('Too few')
  })
})

describe('stepLabel', () => {
  it('names who acts', () => {
    expect(stepLabel('ban', 'team')).toBe('Your ban')
    expect(stepLabel('pick', 'opponent')).toBe('Their pick')
    expect(stepLabel('decider', 'both')).toBe('Decider')
  })
})
