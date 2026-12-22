import { expect, it } from 'vitest'
import type { HistorySeries } from '@/api/generated'
import { gameItems, refItems } from '@/lib/text/game-items'

it('never calls a map with an unknown winner lost', () => {
  const m = { date: '2025-01-01', map: 'lotus', game_number: 1, score: { count: 5, total: 9 } }
  const games = [true, false, null].map((won) => ({ ...m, won }))
  const s = { key: 'k', opponent: 'b', games } as unknown as HistorySeries
  expect(gameItems([s]).map((g) => g.label.split(', ').at(-1))).toEqual([
    'won',
    'lost',
    'result unknown',
  ])
})

it('reads a ref as its place in the series', () => {
  expect(refItems([{ date: '2026-03-04', opponent: 'x', game_number: 2 }])[0].label).toBe('Map 2')
})
