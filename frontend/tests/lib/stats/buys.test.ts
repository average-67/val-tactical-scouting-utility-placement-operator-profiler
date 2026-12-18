import { describe, expect, it } from 'vitest'
import type { BuyRecord } from '@/api/generated'
import { loadoutBounds } from '@/lib/stats/buys'

const record = (from: number | null, below: number | null) =>
  ({ loadout_from: from, loadout_below: below }) as BuyRecord

describe('loadoutBounds', () => {
  it('words each bound from the numbers the API sends', () => {
    expect(loadoutBounds(record(0, 10_000))).toBe('under 10,000 credits')
    expect(loadoutBounds(record(10_000, 20_000))).toBe('10,000 to 20,000 credits')
    expect(loadoutBounds(record(20_000, null))).toBe('20,000 credits or more')
    expect(loadoutBounds(record(null, null))).toBe('')
  })
})
