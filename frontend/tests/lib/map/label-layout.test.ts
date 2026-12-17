import { describe, expect, it } from 'vitest'
import { placeTags } from '@/lib/map/label-layout'

describe('placeTags', () => {
  it('takes the first free side and gives up when none is free', () => {
    expect(placeTags([{ u: 0.5, v: 0.5, text: 'abc' }], [], 200)).toEqual([
      { text: 'abc', x: 125.6, y: 100 },
    ])
    expect(
      placeTags([{ u: 0.5, v: 0.5, text: 'abc' }], [{ x: 125.6, y: 100, hw: 10 }], 200),
    ).toEqual([{ text: 'abc', x: 74.4, y: 100 }])
    expect(placeTags([{ u: 0.99, v: 0.5, text: 'abc' }], [], 200)[0].x).toBeCloseTo(172.4)
    const all = [
      { x: 125.6, y: 100, hw: 10 },
      { x: 74.4, y: 100, hw: 10 },
      { x: 100, y: 80, hw: 10 },
      { x: 100, y: 120, hw: 10 },
    ]
    expect(placeTags([{ u: 0.5, v: 0.5, text: 'abc' }], all, 200)).toEqual([])
  })
})
