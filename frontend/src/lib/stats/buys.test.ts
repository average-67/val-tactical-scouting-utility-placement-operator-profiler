import { describe, expect, it } from 'vitest'
import type { BuyRecord } from '@/api/generated'
import { loadoutBounds, shareTone } from './buys'
import { makeRate } from './rate'

const record = (from: number | null, below: number | null) =>
  ({ loadout_from: from, loadout_below: below }) as BuyRecord

describe('shareTone', () => {
  it('marks a strong share over enough rounds', () => {
    expect(shareTone(makeRate(18, 24, 'rounds'))).toBe('strong')
  })
  it('marks a weak share over enough rounds', () => {
    expect(shareTone(makeRate(8, 24, 'rounds'))).toBe('weak')
  })
  it('leaves an even share and a thin sample unmarked', () => {
    expect(shareTone(makeRate(12, 24, 'rounds'))).toBeUndefined()
    expect(shareTone(makeRate(3, 3, 'rounds'))).toBeUndefined()
    expect(shareTone(makeRate(0, 0, 'rounds'))).toBeUndefined()
  })
})

describe('loadoutBounds', () => {
  it('words each bound from the numbers the API sends', () => {
    expect(loadoutBounds(record(0, 10_000))).toBe('under 10,000 credits')
    expect(loadoutBounds(record(10_000, 20_000))).toBe('10,000 to 20,000 credits')
    expect(loadoutBounds(record(20_000, null))).toBe('20,000 credits or more')
    expect(loadoutBounds(record(null, null))).toBe('')
  })
})
