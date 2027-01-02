import { expect, it } from 'vitest'
import { ACROSS, dotField, LEVELS, sizeOf } from '@/lib/map/dots'

const near = (u: number, v: number) => (d: { u: number; v: number }) =>
  Math.hypot(d.u - u, d.v - v) < 1 / ACROSS

it('draws the busiest spot at the highest level, and nothing far from any point', () => {
  const dots = dotField([
    { u: 0.5, v: 0.5, w: 10 },
    { u: 0.2, v: 0.2, w: 2 },
  ])
  const top = (u: number, v: number) => Math.max(...dots.filter(near(u, v)).map((d) => d.level))
  expect(top(0.5, 0.5)).toBe(LEVELS)
  expect(top(0.2, 0.2)).toBeLessThan(3)
  expect(dots.filter(near(0.8, 0.8))).toEqual([])
})

it('mixes two levels side by side where the value lies between them', () => {
  const flat = Array.from({ length: 400 }, (_, i) => ({
    u: ((i % 20) + 0.5) / 20,
    v: (Math.floor(i / 20) + 0.5) / 20,
    w: 1,
  }))
  const half = flat.map((p) => ({ ...p, w: p.u < 0.5 ? 1 : 0.5 }))
  const levels = new Set(
    dotField(half)
      .filter((d) => d.u > 0.65 && d.u < 0.9 && d.v > 0.2 && d.v < 0.8)
      .map((d) => d.level),
  )
  expect(levels.size).toBeGreaterThan(1)
})

it('keeps the sign of a gap', () => {
  const dots = dotField([
    { u: 0.25, v: 0.5, w: 4 },
    { u: 0.75, v: 0.5, w: -4 },
  ])
  expect(dots.every((d) => d.t > 0 === d.u < 0.5)).toBe(true)
})

it('draws nothing without a point, and a bigger dot for a higher level', () => {
  expect(dotField([])).toEqual([])
  expect(sizeOf(LEVELS)).toBeGreaterThan(sizeOf(1))
})
