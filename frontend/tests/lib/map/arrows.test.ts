import { describe, expect, it } from 'vitest'
import { arrowPath, shareOpacity, shareWidth } from '@/lib/map/arrows'

describe('arrowPath', () => {
  it('runs from the start and stops at the head', () => {
    const p = arrowPath({ u: 0.1, v: 0.5 }, { u: 0.5, v: 0.5 })!
    expect(p.line.x1).toBeCloseTo(10)
    expect(p.line.x2).toBeLessThan(50)
    expect(p.line.y1).toBeCloseTo(50)
    expect(p.head).toContain('50,50')
  })
  it('draws nothing when both ends are in one place', () => {
    expect(arrowPath({ u: 0.2, v: 0.2 }, { u: 0.2, v: 0.2 })).toBeUndefined()
  })
})

describe('share styling', () => {
  it('grows with the share and has a floor', () => {
    expect(shareOpacity(0, 10)).toBeCloseTo(0.35)
    expect(shareOpacity(10, 10)).toBeCloseTo(1)
    expect(shareOpacity(5, 10)).toBeGreaterThan(shareOpacity(2, 10))
    expect(shareWidth(10, 10)).toBeGreaterThan(shareWidth(1, 10))
    expect(shareOpacity(3, 0)).toBeCloseTo(0.35)
  })
})
