import { expect, it } from 'vitest'
import { axisOf } from '@/lib/stats/axis'

it('takes round steps that reach over the highest bar', () => {
  expect(axisOf(27)).toEqual([0, 10, 20, 30])
  expect(axisOf(8)).toEqual([0, 5, 10])
  expect(axisOf(100)).toEqual([0, 25, 50, 75, 100])
  expect(axisOf(1)).toEqual([0, 5])
})
