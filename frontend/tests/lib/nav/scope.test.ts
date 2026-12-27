import { expect, test } from 'vitest'
import { playedScope } from '@/lib/nav/scope'

test('a page with no map picked counts every map they played', () => {
  const played = new Map([
    ['ascent', 12],
    ['bind', 7],
    ['haven', null],
  ])
  expect(playedScope(played)).toEqual({ window: 'all', games: 19 })
  expect(playedScope(played, '2026')).toEqual({ window: '2026', games: 19 })
  expect(playedScope(new Map())).toBeUndefined()
})
