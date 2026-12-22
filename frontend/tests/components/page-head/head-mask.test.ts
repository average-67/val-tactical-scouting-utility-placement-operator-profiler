import { expect, it } from 'vitest'
import { dotSize } from '@/components/page-head/head-mask'

const cells = Array.from({ length: 2500 }, (_, i) => [i % 50, Math.floor(i / 50)] as const)
const sizes = (k: number) => cells.map(([x, y]) => dotSize(k, x, y))
const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length
const empty = (k: number) => sizes(k).filter((s) => s === 0).length / cells.length

it('grows from nothing to the whole picture', () => {
  expect(mean(sizes(0))).toBe(0)
  expect(mean(sizes(0.3))).toBeLessThan(mean(sizes(0.6)))
  expect(new Set(sizes(1))).toEqual(new Set([0, 1]))
})

it('misses more pixels where the picture starts than where it is whole', () => {
  expect(empty(0.2)).toBeGreaterThan(0.2)
  expect(empty(1)).toBeGreaterThan(0.02)
  expect(empty(1)).toBeLessThan(0.1)
})

it('draws the same pattern every time', () => {
  expect(sizes(0.5)).toEqual(sizes(0.5))
})
