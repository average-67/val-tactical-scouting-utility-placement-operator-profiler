import { describe, expect, it } from 'vitest'
import type { Rate } from '@/api/generated'
import { live } from './rate'

const rate = (x: number, n: number, more: Partial<Rate> = {}) => ({ x, n, unit: 'games', hidden: false, low: null, high: null, thin: false, ...more }) as Rate

describe('live', () => {
  it('takes a published rate with rounds, thin or not', () => {
    expect(live(rate(3, 10))).toBe(true)
    expect(live(rate(1, 2, { thin: true }))).toBe(true)
  })

  it('refuses hidden or empty rates', () => {
    expect(live(rate(5, 10, { hidden: true }))).toBe(false)
    expect(live(rate(0, 0))).toBe(false)
  })
})
