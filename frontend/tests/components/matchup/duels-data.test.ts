import { expect, it } from 'vitest'
import type { MapDuel } from '@/api/generated'
import { busiest, DuelMode, duelPair, DuelSide, tally } from '@/components/matchup/duels-data'

const duel = (player: string, against: string, kills: number, deaths: number, more = {}) =>
  ({
    player,
    against,
    kills,
    deaths,
    first_kills: 0,
    first_deaths: 0,
    trade_kills: 0,
    trade_deaths: 0,
    operator_kills: 0,
    operator_deaths: 0,
    damage: 0,
    damage_taken: 0,
    ...more,
  }) as MapDuel

it('sums the duels of a pair over the maps, each side out of both', () => {
  const duels = [duel('a', 'x', 3, 1), duel('a', 'x', 2, 4), duel('a', 'y', 1, 0)]
  expect(duelPair(duels, 'a', 'x', DuelMode.all)).toEqual({
    left: { count: 5, total: 10 },
    right: { count: 5, total: 10 },
  })
})

it('counts zero for a pair without a case, and nothing for a pair that never met', () => {
  const duels = [duel('a', 'x', 3, 1)]
  expect(duelPair(duels, 'a', 'x', DuelMode.first)?.left).toEqual({ count: 0, total: 0 })
  expect(duelPair(duels, 'a', 'z', DuelMode.all)).toBeUndefined()
})

it('reads each kind from its own fields, from either side', () => {
  const duels = [
    duel('a', 'x', 9, 8, {
      first_kills: 2,
      first_deaths: 1,
      trade_kills: 4,
      trade_deaths: 3,
      operator_kills: 6,
      operator_deaths: 5,
      damage: 1500,
      damage_taken: 1200,
    }),
  ]
  const modes = Object.values(DuelMode)
  expect(modes.map((mode) => tally(duels, mode))).toEqual([
    [9, 8],
    [2, 1],
    [4, 3],
    [1500, 1200],
    [6, 5],
  ])
  expect(tally(duels, DuelMode.damage, DuelSide.theirs)).toEqual([1200, 1500])
})

it('puts the players who met most first', () => {
  const duels = [duel('a', 'x', 1, 1), duel('b', 'x', 5, 0), duel('c', 'y', 0, 2)]
  expect(busiest(duels, DuelSide.ours)).toEqual(['b', 'a', 'c'])
  expect(busiest(duels, DuelSide.theirs)).toEqual(['x', 'y'])
})
