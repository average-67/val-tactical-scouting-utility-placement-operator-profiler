import { expect, it } from 'vitest'
import type { HistoryMap, MapDuel } from '@/api/generated'
import { DuelMode, duelGrid } from '@/components/matchup/duels-data'

const duel = (player: string, against: string, kills: number, deaths: number, fk = 0, ok = 0) =>
  ({
    player,
    against,
    kills,
    deaths,
    first_kills: fk,
    first_deaths: 0,
    operator_kills: ok,
    operator_deaths: 0,
  }) as MapDuel
const map = (...duels: MapDuel[]) => ({ duels }) as HistoryMap

it('sums duels over maps into the share the player won', () => {
  const g = duelGrid(
    [map(duel('a', 'x', 3, 1)), map(duel('a', 'x', 2, 4), duel('a', 'y', 1, 0))],
    DuelMode.all,
  )
  expect(g.rows).toEqual(['a'])
  expect(g.cols).toEqual(['x', 'y'])
  expect(g.cells[0][0]).toEqual({ count: 5, total: 10 })
  expect(g.cells[0][1]).toEqual({ count: 1, total: 1 })
})

it('keeps the grid shape and blanks pairs without a kill in the mode', () => {
  const g = duelGrid([map(duel('a', 'x', 3, 1, 2), duel('a', 'y', 5, 0))], DuelMode.first)
  expect(g.cols).toEqual(['y', 'x'])
  expect(g.cells[0][0]).toBeNull()
  expect(g.cells[0][1]).toMatchObject({ count: 2 })
})

it('keeps the 5 busiest players', () => {
  const ds = ['a', 'b', 'c', 'd', 'e', 'f'].map((p, i) => duel(p, 'x', 10 - i, 0))
  expect(duelGrid([map(...ds)], DuelMode.all).rows).toEqual(['a', 'b', 'c', 'd', 'e'])
})
