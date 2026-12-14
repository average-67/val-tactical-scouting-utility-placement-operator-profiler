import { describe, expect, it } from 'vitest'
import { biggestText } from './map-legend'

const p = (weight: number, extra = {}) => ({ id: String(weight), u: 0, v: 0, weight, label: '', ...extra })

describe('biggestText', () => {
  it('carries the sample size of the biggest mark', () => {
    expect(biggestText([p(3, { of: 20 }), p(9, { of: 20 })], 9)).toBe('9/20')
  })
  it('uses the rate of the biggest mark', () => {
    expect(biggestText([p(9, { rate: { x: 9, n: 14 } })], 9)).toBe('9/14')
  })
  it('breaks a tie for the top weight by the largest sample', () => {
    expect(biggestText([p(9, { of: 12 }), p(9, { of: 20 })], 9)).toBe('9/20')
    expect(biggestText([p(9, { of: 20 }), p(9, { of: 12 })], 9)).toBe('9/20')
  })
  it('falls back to the bare count when no sample size is known', () => {
    expect(biggestText([p(9)], 9)).toBe('9')
  })
  it('falls back when the shared max is not on this map', () => {
    expect(biggestText([p(2, { of: 5 })], 9)).toBe('9')
  })
})
