import { expect, it } from 'vitest'
import type { HistoryMap, MapDuel } from '@/api/generated'
import { DuelMode, duelGrid, signed } from '@/components/matchup/duels-data'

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

it('sums duels over maps and takes the difference', () => {
  const g = duelGrid(
    [map(duel('a', 'x', 3, 1)), map(duel('a', 'x', 2, 4), duel('a', 'y', 1, 0))],
    DuelMode.all,
  )
  expect(g.rows).toEqual(['a'])
  expect(g.cols).toEqual(['x', 'y'])
  expect(g.cells[0][0]).toEqual({ kills: 5, deaths: 5, diff: 0 })
  expect(g.cells[0][1]).toEqual({ kills: 1, deaths: 0, diff: 1 })
})

it('keeps the grid shape and blanks pairs without a kill in the mode', () => {
  const g = duelGrid([map(duel('a', 'x', 3, 1, 2), duel('a', 'y', 5, 0))], DuelMode.first)
  expect(g.cols).toEqual(['y', 'x']) // busiest by all kills and deaths
  expect(g.cells[0][0]).toBeNull()
  expect(g.cells[0][1]).toMatchObject({ kills: 2 })
})

it('keeps the 5 busiest players and writes signs', () => {
  const ds = ['a', 'b', 'c', 'd', 'e', 'f'].map((p, i) => duel(p, 'x', 10 - i, 0))
  expect(duelGrid([map(...ds)], DuelMode.all).rows).toEqual(['a', 'b', 'c', 'd', 'e'])
  expect([signed(2), signed(-3), signed(0)]).toEqual(['+2', '−3', '0'])
})
