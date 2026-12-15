import { describe, expect, it } from 'vitest'
import { placeLabels, placeTags } from './label-layout'

const whole = { s: 1, tx: 0, ty: 0 }

describe('placeLabels', () => {
  it('skips a label that would overlap one already placed', () => {
    expect(
      placeLabels(
        [
          { name: 'A', cell: 0 },
          { name: 'B', cell: 0 },
          { name: 'C', cell: 3 },
        ],
        2,
        200,
        whole,
      ),
    ).toEqual([
      { name: 'A', x: 50, y: 50 },
      { name: 'C', x: 150, y: 150 },
    ])
  })

  it('slides a label at the border inward and drops one panned out of view', () => {
    const [edge] = placeLabels([{ name: 'Long name', cell: 0 }], 10, 200, whole)
    expect(edge.x).toBeCloseTo(36.7)
    expect(edge.y).toBe(10)
    expect(placeLabels([{ name: 'A', cell: 0 }], 2, 200, { s: 1, tx: -2, ty: 0 })).toEqual([])
  })
})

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
