import { afterEach, expect, it, vi } from 'vitest'
import { addLedge, aim, inView, touch } from '@/lib/app/winter/snow-land'

const off: (() => void)[] = []
const ledge = (top: number, over: Partial<Parameters<typeof addLedge>[0]> = {}) => {
  const land = vi.fn()
  off.push(
    addLedge({
      boxed: false,
      box: () => new DOMRect(100, top, 50, 20),
      depth: (x) => (x < 30 ? 10 : undefined),
      land,
      missing: () => 0,
      gap: () => undefined,
      ...over,
    }),
  )
  return land
}
afterEach(() => off.splice(0).forEach((run) => run()))

it('a flake lands where its way down meets the snow', () => {
  const land = ledge(200)
  const places = inView(false, 800)
  expect(touch(places, 110, 190, 205)).toBeUndefined()
  const lies = touch(places, 110, 205, 211)
  expect(lies?.y).toBe(210)
  lies?.land(4)
  expect(land).toHaveBeenCalledWith(10, 4)
})

it('it falls on beside the snow, and when it is already far below it', () => {
  ledge(200)
  const places = inView(false, 800)
  expect(touch(places, 140, 205, 211)).toBeUndefined()
  expect(touch(places, 90, 205, 211)).toBeUndefined()
  expect(touch(places, 110, 400, 405)).toBeUndefined()
})

it('the page and the sidebar have their own snow, and places out of view get none', () => {
  ledge(200)
  ledge(900)
  ledge(300, { boxed: true })
  expect(inView(false, 800)).toHaveLength(1)
  expect(inView(true, 800)).toHaveLength(1)
})

it('the wind aims at a place that misses snow', () => {
  ledge(200)
  expect(aim(inView(false, 800))).toBeUndefined()
  ledge(300, { missing: () => 5, gap: () => 7 })
  expect(aim(inView(false, 800))?.at).toBe(7)
})
