import { expect, it } from 'vitest'
import { sinceFrame } from '@/lib/app/motion'

it('never runs an animation backwards when the frame began before its clock was read', () => {
  expect(sinceFrame(1000, 1400)).toBe(0)
})

it('gives seconds, and a short step after a pause', () => {
  expect(sinceFrame(1020, 1000)).toBeCloseTo(0.02)
  expect(sinceFrame(9000, 1000)).toBe(0.05)
})
