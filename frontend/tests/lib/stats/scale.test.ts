import { expect, it } from 'vitest'
import { clockScale, scaleTo } from '@/lib/stats/scale'
import { gapPoints } from '@/lib/stats/tip'

it('ends the axis on a round number just over the largest value', () => {
  expect(scaleTo(49)).toEqual({ top: 50, ticks: [0, 10, 20, 30, 40, 50] })
  expect(scaleTo(50).top).toBe(50)
  expect(scaleTo(84)).toEqual({ top: 100, ticks: [0, 20, 40, 60, 80, 100] })
  expect(scaleTo(0.27).ticks).toEqual([0, 0.1, 0.2, 0.3])
  expect(scaleTo(0)).toEqual({ top: 1, ticks: [0, 1] })
})

it('starts and ends a clock on whole steps around the moments', () => {
  expect(clockScale([340, 960])).toEqual({ from: 300, to: 1200, ticks: [300, 600, 900, 1200] })
  expect(clockScale([300])).toEqual({ from: 300, to: 360, ticks: [300, 360] })
})

it('writes a gap in whole points', () => {
  expect(gapPoints(56.4, 50)).toBe('▲ 6 pts')
  expect(gapPoints(49, 50)).toBe('▼ 1 pt')
  expect(gapPoints(50.2, 50)).toBe('same')
})
