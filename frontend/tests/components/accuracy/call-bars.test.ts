import { expect, it } from 'vitest'
import { percentsOf } from '@/components/accuracy/call-bars'

it('shows one decimal only when both would read the same', () => {
  expect(percentsOf({ count: 58, total: 100 }, { count: 23, total: 100 })).toEqual(['58%', '23%'])
  expect(percentsOf({ count: 603, total: 1000 }, { count: 600, total: 1000 })).toEqual([
    '60.3%',
    '60.0%',
  ])
  expect(percentsOf({ count: 1, total: 2 }, { count: 1, total: 2 })).toEqual(['50%', '50%'])
})
