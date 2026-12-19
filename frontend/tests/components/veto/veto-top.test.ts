import { describe, expect, it } from 'vitest'
import type { Rate, VetoMap } from '@/api/generated'
import { often, top } from '@/components/veto/veto-top'

const rate = (x: number, n: number): Rate =>
  ({ x, n, unit: 'series', hidden: false, low: null, high: null, thin: false }) as Rate
const map = (name: string, x: number, n: number) => ({ map: name, bans: rate(x, n) }) as VetoMap

describe('veto top', () => {
  it('picks the map with most bans and ignores one under the minimum', () => {
    const maps = [map('ascent', 3, 10), map('bind', 6, 10), map('lotus', 1, 1)]
    expect(top(maps, (m) => m.bans)?.map).toBe('bind')
    expect(top([map('lotus', 1, 1)], (m) => m.bans)).toBeUndefined()
  })
  it('says usually from half up', () => {
    expect(often(rate(5, 10))).toBe('Usually')
    expect(often(rate(4, 10))).toBe('Most often')
  })
})
