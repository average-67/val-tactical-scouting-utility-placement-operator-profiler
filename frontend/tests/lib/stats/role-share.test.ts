import { describe, expect, it } from 'vitest'
import type { Player } from '@/api/generated'
import { roleShare } from '@/lib/stats/role-share'

const player = (name: string, own: number, team: number, agents: [string, number][]): Player => ({
  name,
  played: { count: own, total: team },
  agents: agents.map(([agent, n]) => ({ agent, maps: { count: n, total: own } })) as Player['agents'],
  opening: { count: 0, total: 0 },
  rounds: 0,
  operator_survival: null,
  league_operator_survival: null,
})

describe('roleShare', () => {
  it('divides by the maps each player played, not the maps of the team', () => {
    const players = [
      player('main', 10, 10, [
        ['jett', 5],
        ['sova', 5],
      ]),
      player('sub', 2, 10, [['jett', 2]]),
    ]
    const r = roleShare(players, 'duelist')
    expect([r.count, r.total]).toEqual([7, 12])
  })
})
