import { describe, expect, it } from 'vitest'
import type { Habit } from '@/api/generated'
import { standsOut } from '@/lib/stats/flags'
import { outstanding } from '@/lib/stats/habits'

const of = (count: number, total = 100) => ({ count, total })
const habit = (key: Habit['key'], rate: number, league?: number): Habit =>
  ({
    key,
    side: 'attacker',
    rate: of(rate),
    league: league === undefined ? null : of(league),
  }) as Habit

describe('what stands out on the first page', () => {
  it('drops a call the league makes as often', () => {
    expect(standsOut({ ...of(8), league: of(9) })).toBe(false)
    expect(standsOut({ ...of(20), league: of(9) })).toBe(true)
    expect(standsOut({ ...of(8), league: null })).toBe(true)
  })

  it('says a habit in words, the furthest from the league first', () => {
    const rows = [
      habit('spacing', 33, 37),
      habit('pace', 55, 42),
      habit('post_plant', 66, 65),
      habit('light_buy', 31),
    ]
    expect(outstanding(rows).map((x) => x.text)).toEqual([
      'More early first kills on attack',
      'Fewer spread out at the plant',
    ])
  })
})
