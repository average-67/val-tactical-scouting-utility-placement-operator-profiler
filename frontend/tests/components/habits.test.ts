import { expect, it } from 'vitest'
import type { Habit } from '@/api/generated'
import { byGap } from '@/components/habits/habit-board'

const habit = (key: string, count: number, league: number, total = 100) =>
  ({ key, rate: { count, total }, league: { count: league, total: 100 } }) as Habit

it('puts the biggest difference first and habits without rounds last', () => {
  const rows = [habit('comp', 0, 90, 0), habit('pace', 50, 48), habit('trade', 20, 45)]
  expect(byGap(rows).map((h) => h.key)).toEqual(['trade', 'pace', 'comp'])
})
