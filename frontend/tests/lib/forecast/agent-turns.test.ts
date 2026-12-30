import { expect, it } from 'vitest'
import type { HistorySeries, ReplayOut } from '@/api/generated'
import { agentTurns, lastTime, playedBefore } from '@/lib/forecast/agent-turns'

const agent = (player: string, played: string, ...shown: string[]) => ({
  player,
  played,
  shown,
  hit: played === shown[0],
})
const replay = {
  maps: [
    {
      game_number: 1,
      map: 'haven',
      agents: [agent('Ace', 'jett', 'raze', 'jett'), agent('Bee', 'omen')],
    },
    { game_number: 2, map: 'bind', agents: [agent('Ace', 'kay/o', 'kay/o')] },
  ],
} as unknown as ReplayOut

it('asks for each player we named an agent for, with the team-mates shown before', () => {
  const turns = agentTurns(replay)
  expect(turns.map((t) => [t.id, t.group, t.taken, t.list])).toEqual([
    ['0 Ace', '0', ['jett'], ['raze', 'jett']],
    ['1 Ace', '1', ['kayo'], ['kayo']],
  ])
  expect(turns.map((t) => t.before.length)).toEqual([0, 0])
  expect(agentTurns({} as ReplayOut)).toEqual([])
})

it('says how long ago they last played the map, and how it went', () => {
  expect(lastTime({ days: 1, won: true, recent: true })).toBe('1 day before, won')
  expect(lastTime({ days: 118, won: false, recent: false })).toBe('118 days before, lost')
  expect(lastTime({ days: 0, won: null, recent: true })).toBe('the day of their latest map')
})

const series = (key: string, map: string, agent: string) =>
  ({ key, games: [{ map, players: [{ name: 'Ace', agent }] }] }) as unknown as HistorySeries

it('counts only earlier maps of the player on the same map', () => {
  const [turn] = agentTurns(replay)
  const matches = [
    series('now', 'haven', 'jett'),
    series('c', 'haven', 'Jett'),
    series('b', 'haven', 'raze'),
    series('a', 'bind', 'jett'),
  ]
  expect(playedBefore(matches, 'now', turn)).toEqual({ count: 1, total: 2 })
  expect(playedBefore(matches, 'a', turn)).toBeUndefined()
  expect(playedBefore(matches, 'unknown', turn)).toBeUndefined()
})
