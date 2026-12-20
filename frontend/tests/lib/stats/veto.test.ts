import { describe, expect, it } from 'vitest'
import { stepLabel } from '@/lib/stats/veto'

describe('stepLabel', () => {
  it('names who acts', () => {
    expect(stepLabel('ban', 'team')).toBe('Your ban')
    expect(stepLabel('pick', 'opponent')).toBe('Their pick')
    expect(stepLabel('decider', 'both')).toBe('Decider')
  })
})
