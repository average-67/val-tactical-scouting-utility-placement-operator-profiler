import { describe, expect, it } from 'vitest'
import type { Flag, Habit, OperatorOut } from '@/api/generated'
import { flagNote, leagueOf, saidTwice, standsOut } from '@/lib/stats/flags'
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
  it('drops a call the league makes about as often', () => {
    expect(standsOut({ ...of(8), league: of(9) })).toBe(false)
    expect(standsOut({ ...of(11), league: of(9) })).toBe(false)
    expect(standsOut({ ...of(20), league: of(9) })).toBe(true)
    expect(standsOut({ ...of(8), league: null })).toBe(true)
  })

  it('takes the league of an Operator call from the Operator answer, without their own rounds', () => {
    const o = {
      league_hold: { attacker: of(5), defender: of(23) },
      holder_agents: [
        { agent: 'jett', rounds: 80 },
        { agent: 'yoru', rounds: 40 },
      ],
      by_agent: [{ agent: 'jett', held: of(50, 60) }],
    } as unknown as OperatorOut
    const flag = (f: Partial<Flag>) => ({ league: null, side: null, ...f }) as Flag
    const hold = flag({ kind: 'operator_hold', side: 'defender' })
    expect(leagueOf(hold, o)).toEqual(of(23))
    expect(leagueOf(flag({ kind: 'operator_agent', subject: 'jett' }), o)).toEqual(of(30, 70))
    expect(leagueOf(flag({ kind: 'protect_most_played', league: of(9) }), o)).toEqual(of(9))
    expect(leagueOf(hold, undefined)).toBeNull()
  })

  it('says a habit in words, the furthest from the league first', () => {
    const rows = [
      habit('spacing', 33, 37),
      habit('pace', 55, 42),
      habit('post_plant', 66, 65),
      habit('light_buy', 31),
    ]
    expect(outstanding(rows).map((x) => x.text)).toEqual([
      'More early first kills',
      'Fewer spread out at the plant',
    ])
  })

  it('says a map once when it is their best and their most played', () => {
    const flag = (kind: Flag['kind'], subject: string) => ({ kind, subject }) as Flag
    const best = flag('protect_best_win_rate', 'lotus')
    const same = [best, flag('protect_most_played', 'lotus')]
    const other = [best, flag('protect_most_played', 'bind')]
    expect(same.map((f) => saidTwice(f, same))).toEqual([false, true])
    expect(other.map((f) => saidTwice(f, other))).toEqual([false, false])
    expect(flagNote(best, same)).toBe('This team’s best and most played map')
    expect(flagNote(best, other)).toBe('This team’s best map')
  })
})
