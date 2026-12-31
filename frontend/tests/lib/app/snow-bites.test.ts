import { expect, it, vi } from 'vitest'
import { bitesPath, sweep } from '@/lib/app/winter/snow-bites'
import { addTarget, carry, hold, loose, release, step } from '@/lib/app/winter/snow-bits'

it('cleans the whole way of the cursor, and each spot once', () => {
  const once = sweep([], { x: 0, y: 2 }, { x: 20, y: 2 }, 1)
  expect(once.map((b) => b.x)).toEqual([2, 4, 6, 8, 10, 12, 14, 16, 18, 20])
  expect(sweep(once, { x: 0, y: 2 }, { x: 20, y: 2 }, 2)).toBe(once)
  expect(bitesPath(once).match(/M/g)).toHaveLength(10)
})

it('throws the snowball that was held, and it bursts on what it hits', () => {
  const hit = vi.fn()
  const gone = addTarget({ box: () => new DOMRect(200, 0, 40, 400), hit })
  hold(100, 100)
  carry(130, 100, 0.02)
  expect(loose.held?.vx).toBeGreaterThan(0)
  release()
  expect(loose.flying).toHaveLength(1)
  for (let i = 0; i < 60 && loose.flying.length; i++) step(0.016, 1000, 1000)
  expect(hit).toHaveBeenCalledOnce()
  expect(loose.bits.length).toBeGreaterThan(0)
  gone()
})
