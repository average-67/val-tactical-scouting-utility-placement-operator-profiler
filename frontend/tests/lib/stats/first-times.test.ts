import { expect, it } from 'vitest'
import type { HistoryMap, HistorySeries, HistoryVeto } from '@/api/generated'
import { firstAgents, firstMapPicks } from '@/lib/stats/first-times'

const map = (game_number: number, players: [string, string][], agents: string[] = []) =>
  ({
    game_number,
    map: 'ascent',
    agents,
    players: players.map(([name, agent]) => ({ name, agent })),
  }) as unknown as HistoryMap
const series = (key: string, games: HistoryMap[], picks: string[] = []) =>
  ({
    key,
    games,
    veto: picks.map((m) => ({ who: 'team', kind: 'pick', map: m }) as HistoryVeto),
  }) as HistorySeries
const old = (n: number) =>
  series(
    'old',
    Array.from({ length: n }, (_, i) => map(i + 1, [['Ann', 'omen']])),
  )

it('marks an agent new to a player with 20 or more earlier maps', () => {
  const now = series('now', [map(1, [['Ann', 'viper']]), map(2, [['Ann', 'viper']])])
  expect(firstAgents([now, old(20)], 'now')).toEqual([
    { map: 'ascent', agent: 'viper', player: 'Ann', before: 20 },
  ])
  expect(firstAgents([now, old(19)], 'now')).toEqual([])
})

it('says nothing when a map without player detail had the agent', () => {
  const now = series('now', [map(1, [['Ann', 'viper']])])
  const bare = series('bare', [map(1, [], ['viper'])])
  expect(firstAgents([now, bare, old(20)], 'now')).toEqual([])
  expect(firstAgents([now], 'gone')).toEqual([])
})

it('marks a map picked for the first time after 10 or more picks', () => {
  const now = series('now', [], ['split'])
  const before = (n: number) => series('before', [], Array(n).fill('ascent'))
  expect(firstMapPicks([now, before(10)], 'now')).toEqual(['split'])
  expect(firstMapPicks([now, before(9)], 'now')).toEqual([])
  expect(firstMapPicks([before(10), now], 'now')).toEqual([])
})
