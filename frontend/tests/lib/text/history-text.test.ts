import { expect, it } from 'vitest'
import type { HistorySeries } from '@/api/generated'
import { dateTip, historyOptions, shortDate } from '@/lib/text/history-text'

const series = (opponent: string, map: string, agents: string[]): HistorySeries => ({
  key: opponent,
  date: '2025-01-01',
  event: 'e',
  stage: 'Playoffs',
  best_of: 3,
  opponent,
  score: { count: 1, total: 1 },
  won: true,
  replay: false,
  review: false,
  veto: [],
  games: [
    {
      game_number: 1,
      date: '',
      map,
      won: true,
      score: { count: 13, total: 20 },
      picked_by: null,
      detail: false,
      players: [],
      duels: [],
      utility: [],
      rounds: [],
      agents,
      their_agents: ['sova'],
    },
  ],
})

it('lists each opponent, map and agent once, most games first', () => {
  const o = historyOptions([series('nrg', 'haven', ['omen']), series('nrg', 'bind', ['omen'])])
  expect(o).toEqual({
    opponents: [{ value: 'nrg', count: 2 }],
    maps: [
      { value: 'bind', count: 1 },
      { value: 'haven', count: 1 },
    ],
    agents: [
      { value: 'omen', count: 2 },
      { value: 'sova', count: 2 },
    ],
  })
})

it('writes the day first and names the month in the tooltip', () => {
  expect(shortDate('2026-10-03')).toBe('3/10/2026')
  expect(dateTip('2026-10-03')).toBe('3 Oct 2026')
})
