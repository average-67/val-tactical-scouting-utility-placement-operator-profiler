import { describe, expect, it } from 'vitest'
import type { Fights, MapFights } from '@/api/generated'
import { totalsOf } from '../../../helpers/totals'
import {
  bestWorst,
  kdText,
  perRound,
  sideCard,
  snipersFirst,
  styles,
  tradeNames,
  tradePair,
} from '@/components/players/fights/fights-data'
import type { Fought } from '@/components/players/fights/fights-data'
import { tipText } from '@/lib/stats/tip'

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
  ({
    name,
    fights: f,
    totals: totalsOf({ kills: f.kills, deaths: f.deaths, maps: 5, survived: f.survived }),
    guns: [],
    maps: [],
    lurks: null,
  }) as unknown as Fought
const map = (name: string, kills: number, deaths: number, maps = 3) =>
  ({ map: name, won: s(1, maps), kills, deaths }) as MapFights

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

it('puts a share of a player beside its attack and defence parts', () => {
  const p = {
    fights: { kast: s(30, 40) },
    sides: [
      { side: 'attacker', fights: { kast: s(18, 20) } },
      { side: 'defender', fights: { kast: s(12, 20) } },
    ],
  } as unknown as Fought
  expect(tipText(sideCard('OXY', (f) => f.kast, p, { sub: 'KAST' }))).toBe(
    'OXY\nKAST\n75%, 30/40 rounds\nAttack: 90%, 18/20 rounds\nDefence: 60%, 12/20 rounds',
  )
})

describe('trades', () => {
  const p = (name: string, deaths: number, trades: Record<string, number>) => ({
    ...player(name, fights(0, deaths, 0)),
    trades: Object.entries(trades).map(([teammate, n]) => ({ teammate, traded: s(n, deaths) })),
  })
  const roster = [
    p('a', 50, { b: 5 }),
    p('b', 40, { a: 2, c: 1 }),
    p('c', 30, { gone: 3 }),
    p('d', 20, {}),
  ]
  it('sets the trades of the left player beside those of the other', () => {
    expect(tradePair(roster, 'a', 'b')).toEqual({ left: s(2, 40), right: s(5, 50) })
  })
  it('counts none of the deaths when the trades went only one way', () => {
    expect(tradePair(roster, 'c', 'b')).toEqual({ left: s(1, 40), right: s(0, 30) })
    expect(tradePair(roster, 'b', 'c')).toEqual({ left: s(0, 30), right: s(1, 40) })
  })
  it('has no pair with oneself or without a trade', () => {
    expect(tradePair(roster, 'a', 'a')).toBeUndefined()
    expect(tradePair(roster, 'a', 'd')).toBeUndefined()
  })
  it('names the players first, then every teammate they have a pair with', () => {
    expect(tradeNames(roster, roster)).toEqual(['a', 'b', 'c', 'd'])
    expect(tradeNames([roster[2]], roster)).toEqual(['c', 'b'])
    expect(tradeNames([roster[1]], roster)).toEqual(['b', 'a', 'c'])
  })
})
