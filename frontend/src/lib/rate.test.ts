import { describe, expect, it } from 'vitest'
import type { Rate } from '@/api/generated'
import { live, makeRate, percentText } from './rate'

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

describe('makeRate', () => {
  it('builds a shown rate and agrees with the old rate()', async () => {
    const { rate: old } = await import('./rates')
    expect(makeRate(3, 10, 'rounds')).toEqual({ x: 3, n: 10, unit: 'rounds', hidden: false, low: null, high: null, thin: false })
    expect(old).toBe(makeRate)
    expect(makeRate(5, 7, 'casts').thin).toBe(true)
  })
})

describe('percentText', () => {
  it('rounds a shown rate', () => {
    expect(percentText(rate(1, 3))).toBe('33%')
    expect(percentText(rate(0, 10))).toBe('0%')
  })
  it('dashes a hidden or empty rate', () => {
    expect(percentText(rate(5, 10, { hidden: true }))).toBe('–')
    expect(percentText(rate(0, 0))).toBe('–')
  })
})
