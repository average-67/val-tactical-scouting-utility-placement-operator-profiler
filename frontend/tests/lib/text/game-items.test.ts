import { expect, it } from 'vitest'
import type { HistorySeries } from '@/api/generated'
import { gameItemsFromHistory } from '@/lib/text/game-items'

it('never calls a map with an unknown winner lost', () => {
  const m = { date: '2025-01-01', map: 'lotus', game_number: 1, score: { count: 5, total: 9 } }
  const games = [true, false, null].map((won) => ({ ...m, won }))
  const s = { key: 'k', opponent: 'b', games } as unknown as HistorySeries
  expect(gameItemsFromHistory([s]).map((g) => g.label.split(', ').at(-1))).toEqual([
    'won',
    'lost',
    'result unknown',
  ])
})
