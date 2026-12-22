import { describe, expect, it } from 'vitest'
import { stepLabel } from '@/lib/stats/veto'

describe('stepLabel', () => {
  it('names who acts', () => {
    expect(stepLabel('ban', 'Cloud9')).toBe('Cloud9 ban')
    expect(stepLabel('pick', 'NRG')).toBe('NRG pick')
    expect(stepLabel('decider', 'both')).toBe('Decider')
  })
})
