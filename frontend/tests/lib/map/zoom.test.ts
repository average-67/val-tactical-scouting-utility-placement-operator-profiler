import { expect, it } from 'vitest'
import { MOST_ZOOM, panBy, WHOLE_VIEW, zoomAt } from '@/lib/map/zoom'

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
