import { describe, expect, it } from 'vitest'
import type { Rate } from '@/api/generated'
import { confident } from './rate'

const rate = (x: number, n: number, more: Partial<Rate> = {}) => ({ x, n, unit: 'games', hidden: false, low: null, high: null, thin: false, ...more }) as Rate

describe('confident', () => {
  it('takes 30% or more of 10 or more', () => {
    expect(confident(rate(3, 10))).toBe(true)
    expect(confident(rate(36, 142))).toBe(false)
  })

  it('refuses small, hidden or thin samples', () => {
    expect(confident(rate(5, 9))).toBe(false)
    expect(confident(rate(5, 10, { hidden: true }))).toBe(false)
    expect(confident(rate(5, 10, { thin: true }))).toBe(false)
    expect(confident(undefined)).toBe(false)
  })
})
