import { describe, expect, it } from 'vitest'
import { rate } from './rates'

describe('rate', () => {
  it('builds a shown rate with no interval', () => {
    expect(rate(3, 10, 'rounds')).toEqual({ x: 3, n: 10, unit: 'rounds', hidden: false, low: null, high: null, thin: false })
  })

  it('is thin below 8 and solid from 8', () => {
    expect(rate(0, 0, 'rounds').thin).toBe(true)
    expect(rate(5, 7, 'casts').thin).toBe(true)
    expect(rate(5, 8, 'casts').thin).toBe(false)
  })
})
