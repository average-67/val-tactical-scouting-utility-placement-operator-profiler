import { expect, test } from 'vitest'
import { rankOf } from '@/lib/stats/shapes'

test('a share of few rounds ranks below every share that can be read', () => {
  expect(rankOf({ count: 2, total: 2 })).toBeLessThan(rankOf({ count: 0, total: 40 }))
  expect(rankOf({ count: 0, total: 0 })).toBe(-1)
  expect(rankOf({ count: 30, total: 40 })).toBe(75)
})
