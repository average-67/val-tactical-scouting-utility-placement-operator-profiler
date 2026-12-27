import { afterEach, expect, it } from 'vitest'
import { addLedge, inView } from '@/lib/app/snow-land'
import { sky, snowOn } from '@/lib/app/snowfall'

const off: (() => void)[] = []
afterEach(() => off.splice(0).forEach((run) => run()))

const CALM = { left: 0, top: 0, pace: 1 }
const run = (s: ReturnType<typeof sky>, seconds: number, until = () => false) => {
  for (let t = 0; t < seconds; t += 1 / 30) {
    snowOn(s, inView(false, s.height), { ...CALM, t: t * 1000, dt: 1 / 30 })
    if (until()) return t
  }
  return seconds
}
/** A drift 200 px wide that misses `cells`, `top` px under the top of the window. */
const drift = (top: number, cells: number) => {
  const pile = { missing: cells }
  off.push(
    addLedge({
      boxed: false,
      box: () => new DOMRect(300, top, 200, 20),
      depth: () => 0,
      land: (_, size) => (pile.missing = Math.max(0, pile.missing - size * 2)),
      missing: () => pile.missing,
      gap: () => (pile.missing ? Math.random() * 200 : undefined),
    }),
  )
  return pile
}

it('fills a drift near the top of the page within half a minute', () => {
  const pile = drift(24, 300)
  expect(run(sky(1400, 1000, 22000), 60, () => !pile.missing)).toBeLessThan(30)
})

it('fills a drift at the foot of the page too', () => {
  const pile = drift(900, 100)
  expect(run(sky(1400, 1000, 22000), 90, () => !pile.missing)).toBeLessThan(45)
})

it('snows harder while snow is missing, and eases off when the drift is full', () => {
  const pile = drift(24, 300)
  const s = sky(1400, 1000, 22000)
  run(s, 4)
  expect(s.flakes.length).toBeGreaterThan(s.usual)
  pile.missing = 0
  run(s, 200)
  expect(s.flakes.length).toBeLessThan(s.usual * 1.1)
})

it('keeps the same number of flakes when nothing is missing', () => {
  const s = sky(1400, 1000, 22000)
  run(s, 30)
  expect(s.flakes).toHaveLength(s.usual)
})
