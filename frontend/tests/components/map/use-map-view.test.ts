import { describe, expect, it } from 'vitest'
import { pickTags, tagText } from '@/components/map/use-map-view'
import type { MapPoint } from '@/components/map/use-map-view'

const p = (id: string, u: number, v: number, weight: number, extra: Partial<MapPoint> = {}) => ({
  id,
  u,
  v,
  weight,
  label: id,
  ...extra,
})
const same = (u: number, v: number) => ({ fx: u, fy: v })

describe('tagText', () => {
  it('prefers the tag, then the rate, then the weight', () => {
    expect(tagText(p('a', 0, 0, 5, { tag: 'T' }), 'casts')).toBe('T')
    expect(tagText(p('a', 0, 0, 5, { of: 9 }), 'casts')).toBe('5/9 casts')
    expect(tagText(p('a', 0, 0, 5), 'casts')).toBe('5 casts')
  })
})

describe('pickTags', () => {
  it('takes the heaviest three that sit apart and skips zero weight', () => {
    const shown = [
      p('a', 0.1, 0.1, 5),
      p('b', 0.12, 0.1, 9),
      p('c', 0.5, 0.5, 4),
      p('d', 0.9, 0.9, 3),
      p('e', 0.3, 0.9, 2),
      p('z', 0.7, 0.2, 0),
    ]
    const tags = pickTags(shown, 'casts', same, 520)
    expect(tags.map((t) => t.text)).toEqual(['9 casts', '4 casts', '3 casts'])
  })
  it('drops points that are off screen', () => {
    const shown = [p('a', 0.5, 0.5, 5), p('b', 0.9, 0.9, 4)]
    const toScreen = (u: number, v: number) => ({ fx: u * 1.5, fy: v * 1.5 })
    expect(pickTags(shown, 'casts', toScreen, 520).map((t) => t.text)).toEqual(['5 casts'])
  })
  it('is empty without points', () => {
    expect(pickTags([], 'casts', same, 520)).toEqual([])
  })
})
