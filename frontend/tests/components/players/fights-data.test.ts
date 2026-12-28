import { describe, expect, it } from 'vitest'
import type { Fights, MapFights, Player } from '@/api/generated'
import {
  bestWorst,
  kdText,
  perRound,
  snipersFirst,
  styles,
  tradeNames,
  tradePair,
} from '@/components/players/fights-data'
import type { Fought } from '@/components/players/fights-data'

const s = (count: number, total: number) => ({ count, total })
const fights = (kills: number, deaths: number, first: number, clutch = s(0, 0)): Fights => ({
  rounds: 100,
  kills,
  deaths,
  assists: 0,
  damage: 12_000,
  head: s(0, 0),
  first_kills: s(first, 100),
  first_deaths: s(0, 100),
  kast: s(70, 100),
  survived: s(100 - deaths, 100),
  clutches: clutch,
})
const player = (name: string, f: Fights) =>
  ({ name, fights: f, guns: [], lurks: null }) as unknown as Fought
const map = (name: string, kills: number, deaths: number, maps = 3) =>
  ({ map: name, won: s(1, maps), fights: fights(kills, deaths, 0) }) as MapFights

describe('fights data', () => {
  it('reads kills per death and damage a round', () => {
    expect(kdText(fights(110, 100, 0))).toBe('1.10')
    expect(perRound(fights(0, 0, 0))).toBe(120)
  })
  it('names the best and the hardest map from 3 maps on it', () => {
    const out = bestWorst([map('lotus', 30, 20), map('haven', 10, 20), map('pearl', 50, 10, 2)])
    expect([out.best?.map, out.worst?.map]).toEqual(['lotus', 'haven'])
  })
  it('gives each style to the team leader only', () => {
    const out = styles([
      player('a', fights(80, 60, 20, s(5, 12))),
      player('b', fights(70, 80, 8, s(2, 12))),
    ])
    expect(out.get('a')?.map((x) => x.key)).toEqual(['entry', 'clutch', 'survivor'])
    expect(out.get('b')).toEqual([])
  })
  it('puts the player with the most sniper rounds first, from 10% of their rounds', () => {
    const gun = (name: string, count: number, rounds = 100) => ({
      ...player(name, { ...fights(1, 1, 0), rounds }),
      guns: [{ kind: 'sniper', weapon: 'operator', rounds: s(count, rounds) }],
    })
    const order = snipersFirst([gun('a', 9), gun('b', 5, 10), gun('c', 10), gun('d', 0)])
    expect(order.map((p) => p.name)).toEqual(['c', 'b', 'a', 'd'])
  })
})

describe('trades', () => {
  const p = (name: string, trades: Record<string, [number, number]>) =>
    ({
      name,
      trades: Object.entries(trades).map(([teammate, [count, total]]) => ({
        teammate,
        traded: { count, total },
      })),
    }) as unknown as Player
  const roster = [p('a', { b: [5, 50] }), p('b', { a: [2, 40], c: [1, 40] })]
  it('sets the trades of the left player beside those of the other', () => {
    expect(tradePair(roster, 'a', 'b')).toEqual({
      left: { count: 2, total: 40 },
      right: { count: 5, total: 50 },
    })
  })
  it('has no pair with oneself or with a player out of the roster', () => {
    expect(tradePair(roster, 'a', 'a')).toBeUndefined()
    expect(tradePair(roster, 'b', 'c')).toBeUndefined()
  })
  it('names the players and every teammate who traded them once', () => {
    expect(tradeNames(roster)).toEqual(['a', 'b', 'c'])
  })
})
