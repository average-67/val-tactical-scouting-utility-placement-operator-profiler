import { afterEach, expect, it, vi } from 'vitest'
import {
  addTarget,
  carry,
  fall,
  hold,
  loose,
  onWake,
  release,
  step,
  toss,
} from '@/lib/app/snow-bits'

const W = 1000
const H = 800
const run = (seconds: number) => {
  let more = true
  for (let t = 0; t < seconds; t += 0.02) more = step(0.02, W, H)
  return more
}

afterEach(() => onWake(() => {})())

it('bits fall and are gone after a moment', () => {
  toss(100, 100, 5)
  expect(loose.bits).toHaveLength(5)
  expect(run(2)).toBe(false)
  expect(loose.bits).toHaveLength(0)
})

it('a ball stays in the hand until it is let go, then flies the way it was moved', () => {
  hold(100, 400)
  expect(run(1)).toBe(true)
  for (let x = 110; x <= 200; x += 10) carry(x, 400, 0.016)
  release()
  step(0.02, W, H)
  expect(loose.held).toBeUndefined()
  expect(loose.flying[0].vx).toBeGreaterThan(300)
  expect(run(3)).toBe(false)
})

it('a ball that meets a figure hits it once and breaks', () => {
  const hit = vi.fn()
  const off = addTarget({ box: () => new DOMRect(90, 300, 40, 40), hit })
  hold(100, 200)
  release()
  run(2)
  expect(hit).toHaveBeenCalledOnce()
  off()
  hold(100, 200)
  release()
  run(2)
  expect(hit).toHaveBeenCalledOnce()
})

it('a new flake falls from above and lands once', () => {
  const land = vi.fn()
  fall(() => ({ x: 50, y: 400 }), 200, land)
  step(0.02, W, H)
  expect(loose.falling[0].above).toBeGreaterThan(100)
  expect(land).not.toHaveBeenCalled()
  expect(run(4)).toBe(false)
  expect(land).toHaveBeenCalledOnce()
})
