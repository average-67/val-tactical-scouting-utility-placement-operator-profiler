import { expect, it } from 'vitest'
import { againstAverage, filledOf, placeOf, SQUARES } from '@/lib/stats/squares'

const filled = (percent: number) =>
  Array.from({ length: SQUARES }, (_, i) => Number(filledOf(percent, i).toFixed(2)))

it('fills a part of a square, so 8% and 16% look different', () => {
  expect(filled(8)).toEqual([0.4, 0, 0, 0, 0])
  expect(filled(16)).toEqual([0.8, 0, 0, 0, 0])
  expect(filled(50)).toEqual([1, 1, 0.5, 0, 0])
})

it('fills none at 0% and all at 100%', () => {
  expect(new Set(filled(0))).toEqual(new Set([0]))
  expect(new Set(filled(100))).toEqual(new Set([1]))
})

it('puts the average in the middle and never leaves the bar', () => {
  expect(againstAverage(4, 5)).toEqual({ part: 0.4, line: 0.5 })
  expect(againstAverage(20, 5)).toEqual({ part: 1, line: 0.25 })
  expect(againstAverage(90, 80)).toEqual({ part: 0.9, line: 0.8 })
  expect(againstAverage(0, 0)).toEqual({ part: 0, line: 0 })
})

it('compares the two percents as they are shown', () => {
  expect(placeOf(4, 6)).toBe('Below average')
  expect(placeOf(11, 9)).toBe('Above average')
  expect(placeOf(5.4, 4.6)).toBe('Average')
})
