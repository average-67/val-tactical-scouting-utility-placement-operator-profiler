import { describe, expect, it } from 'vitest'
import type { Player, Rate } from '@/api/generated'
import { agentColumns, leanings, topPlayers } from '@/components/players/players-data'

const rate = (x: number, n: number): Rate =>
  ({ x, n, unit: 'maps', hidden: false, low: null, high: null, thin: false }) as Rate
const player = (name: string, agents: [string, number][]): Player =>
  ({
    name,
    agents: agents.map(([agent, x]) => ({ agent, maps: rate(x, 20) })),
  }) as unknown as Player

describe('players data', () => {
  const players = [
    player('a', [
      ['jett', 15],
      ['raze', 5],
    ]),
    player('b', [['sova', 8]]),
    player('c', [['jett', 12]]),
  ]
  it('keeps players whose top agent is half of their maps, biggest first', () => {
    expect(leanings(players).map((l) => l.pl.name)).toEqual(['a', 'c'])
  })
  it('lists top agents of every player, limited', () => {
    expect(topPlayers(players, 2).map((l) => l.pl.name)).toEqual(['a', 'c'])
  })
  it('orders agent columns by total maps', () => {
    expect(agentColumns(players, 3)).toEqual(['jett', 'sova', 'raze'])
  })
})
