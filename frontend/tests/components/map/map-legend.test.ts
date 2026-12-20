import { describe, expect, it } from 'vitest'
import { biggestText } from '@/components/map/map-legend'

const p = (weight: number, extra = {}) => ({
  id: String(weight),
  u: 0,
  v: 0,
  weight,
  label: '',
  ...extra,
})

describe('biggestText', () => {
  it('carries the sample size of the biggest mark', () => {
    expect(biggestText([p(3, { of: 20 }), p(9, { of: 20 })], 9)).toBe('9/20')
  })
  it('uses the rate of the biggest mark', () => {
    expect(biggestText([p(9, { rate: { count: 9, total: 14 } })], 9)).toBe('9/14')
  })
  it('breaks a tie for the top weight by the largest sample', () => {
    expect(biggestText([p(9, { of: 12 }), p(9, { of: 20 })], 9)).toBe('9/20')
    expect(biggestText([p(9, { of: 20 }), p(9, { of: 12 })], 9)).toBe('9/20')
  })
  it('never shows a bare count', () => {
    expect(biggestText([p(9)], 9)).toBeUndefined()
    expect(biggestText([], 9)).toBeUndefined()
  })
  it('uses the biggest shown mark when the shared max is not on this map', () => {
    expect(biggestText([p(2, { of: 5 }), p(4, { of: 11 })], 9)).toBe('4/11')
  })
})
