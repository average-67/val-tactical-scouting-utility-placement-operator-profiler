import { describe, expect, it } from 'vitest'
import type { Player } from '@/api/generated'
import { makeRate as rate } from '@/lib/stats/rate'
import { roleShare } from '@/lib/stats/role-share'

const player = (name: string, own: number, team: number, agents: [string, number][]): Player => ({
  evidence: 'history',
  name,
  played: rate(own, team, 'maps'),
  agents: agents.map(([agent, n]) => ({ agent, maps: rate(n, own, 'maps') })) as Player['agents'],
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
    expect([r.x, r.n]).toEqual([7, 12])
  })
})
