import { expect, it } from 'vitest'
import { byEvent } from '@/lib/stats/trend'

const games = (event: string, hits: number, total: number) =>
  Array.from({ length: total }, (_, i) => ({ event, hit: i < hits }))

it('makes one point an event, and joins an event of too few with the next', () => {
  const points = byEvent([
    ...games('Spring', 2, 10),
    ...games('Cup', 1, 3),
    ...games('Summer', 4, 9),
    ...games('Worlds', 5, 10),
  ])
  expect(points).toEqual([
    { name: 'Spring', share: { count: 2, total: 10 } },
    { name: 'Cup to Summer', share: { count: 5, total: 12 } },
    { name: 'Worlds', share: { count: 5, total: 10 } },
  ])
})

it('joins a short last event with the one before, and loses no game', () => {
  const points = byEvent([
    ...games('A', 1, 8),
    ...games('B', 1, 8),
    ...games('C', 1, 8),
    ...games('D', 1, 2),
  ])
  expect(points.at(-1)).toEqual({ name: 'C to D', share: { count: 2, total: 10 } })
  expect(points.reduce((sum, p) => sum + p.share.total, 0)).toBe(26)
})

it('draws no line from fewer than three points', () => {
  expect(byEvent([...games('A', 1, 20), ...games('B', 1, 20)])).toEqual([])
  expect(byEvent([])).toEqual([])
})
