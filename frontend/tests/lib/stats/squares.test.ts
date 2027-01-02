import { expect, it } from 'vitest'
import { filledOf, SQUARES } from '@/lib/stats/squares'

const filled = (percent: number) =>
  Array.from({ length: SQUARES }, (_, i) => Number(filledOf(percent, i).toFixed(2)))

it('fills a part of a square, so 8% and 16% look different', () => {
  expect(filled(8).slice(0, 3)).toEqual([0.8, 0, 0])
  expect(filled(16).slice(0, 3)).toEqual([1, 0.6, 0])
})

it('fills none at 0% and all at 100%', () => {
  expect(new Set(filled(0))).toEqual(new Set([0]))
  expect(new Set(filled(100))).toEqual(new Set([1]))
})
