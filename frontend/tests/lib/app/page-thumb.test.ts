import { expect, it } from 'vitest'
import { MIN_THUMB, pageThumb } from '@/lib/app/page-thumb'

it('shows no thumb when the page fits the window', () => {
  expect(pageThumb(0, 900, 900)).toBeNull()
})

it('sizes the thumb by the visible share and moves it with the scroll', () => {
  expect(pageThumb(0, 2000, 1000)).toEqual({ height: 500, top: 0, ratio: 2 })
  expect(pageThumb(500, 2000, 1000)?.top).toBe(250)
  expect(pageThumb(1000, 2000, 1000)?.top).toBe(500)
})

it('keeps the thumb grabbable on long pages and inside the track on overscroll', () => {
  const long = pageThumb(99_000, 100_000, 1000)!
  expect(long.height).toBe(MIN_THUMB)
  expect(long.top).toBe(1000 - MIN_THUMB)
  expect(pageThumb(-40, 2000, 1000)?.top).toBe(0)
  expect(pageThumb(1200, 2000, 1000)?.top).toBe(500)
})
