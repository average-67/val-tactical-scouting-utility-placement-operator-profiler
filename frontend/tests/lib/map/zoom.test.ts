import { expect, it } from 'vitest'
import { areaView, MOST_ZOOM, panBy, WHOLE_VIEW, zoomAt } from '@/lib/map/zoom'

it('keeps the point under the pointer in its place', () => {
  const view = zoomAt(WHOLE_VIEW, 2, 0.25, 0.75)
  expect((0.25 - view.tx) / view.s).toBeCloseTo(0.25)
  expect((0.75 - view.ty) / view.s).toBeCloseTo(0.75)
})

it('never zooms past its ends or shows a place outside the map', () => {
  expect(zoomAt(WHOLE_VIEW, 100).s).toBe(MOST_ZOOM)
  expect(zoomAt(zoomAt(WHOLE_VIEW, 2, 1, 1), 0.01)).toEqual(WHOLE_VIEW)
  expect(panBy(zoomAt(WHOLE_VIEW, 2), 5, -5)).toEqual({ s: 2, tx: 0, ty: -1 })
})

it('puts an area in the middle, and stops at the edge of the map', () => {
  expect(areaView({ u: 0.5, v: 0.4 })).toEqual({ s: 2, tx: -0.5, ty: expect.closeTo(-0.3) })
  expect(areaView({ u: 0.1, v: 0.95 })).toEqual({ s: 2, tx: 0, ty: -1 })
})
