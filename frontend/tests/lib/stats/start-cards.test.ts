import { describe, expect, it } from 'vitest'
import type { EvalRow, Habit, OperatorOut, Rate, TestNote } from '@/api/generated'
import {
  evalRow,
  heldLine,
  heldNote,
  heldNotes,
  heldRate,
  heldRows,
  pickComp,
  pickOperatorMap,
  strongestSide,
  tested,
} from '@/lib/stats/start-cards'

const rate = (x: number, n: number, more: Partial<Rate> = {}) =>
  ({ x, n, unit: 'rounds', hidden: false, low: null, high: null, thin: false, ...more }) as Rate
const note = (key: string, repeats: boolean) =>
  ({ key, evidence: repeats ? 'repeats' : 'history', maps: 1200, teams: 30 }) as unknown as TestNote
const evalOf = (kind: string, beats: boolean, hit: Rate) =>
  ({ kind, evidence: beats ? 'repeats' : 'history', hit, league: rate(1, 4) }) as unknown as EvalRow

describe('start cards', () => {
  it('tested picks only a repeating note of the key', () => {
    expect(tested([note('habit.comp', false), note('habit.trade', true)], 'comp')).toBeUndefined()
    expect(tested([note('habit.comp', true)], 'comp')?.habit).toBe('comp')
  })

  it('heldLine names the maps and teams tested', () => {
    expect(heldLine(note('habit.comp', true), 'Held.')).toBe(
      'Held. Tested on 1,200 maps of 30 teams.',
    )
  })

  it('strongestSide takes the side with the higher solid hold', () => {
    const o = { hold: { defender: rate(5, 10), attacker: rate(8, 10) } } as unknown as OperatorOut
    expect(strongestSide(o)).toBe('attacker')
    expect(strongestSide(undefined)).toBeUndefined()
  })

  it('pickOperatorMap takes the map with the most holds', () => {
    const o = {
      by_map: [
        { map: 'a', hold: rate(3, 10) },
        { map: 'b', hold: rate(7, 10) },
        { map: 'c', hold: rate(9, 10, { hidden: true }) },
      ],
    } as unknown as OperatorOut
    expect(pickOperatorMap(o)).toBe('b')
  })

  it('pickComp needs a repeating comp at 25% or more', () => {
    const h = (r: Rate, repeats = true) =>
      [
        { key: 'comp', evidence: repeats ? 'repeats' : 'history', comp: ['jett'], rate: r },
      ] as unknown as Habit[]
    expect(pickComp(h(rate(3, 10)))).toBeDefined()
    expect(pickComp(h(rate(2, 10)))).toBeUndefined()
    expect(pickComp(h(rate(5, 10), false))).toBeUndefined()
  })

  it('evalRow needs a solid hit that beats the league', () => {
    expect(evalRow([evalOf('comp', false, rate(5, 10))], 'comp')).toBeUndefined()
    expect(evalRow([evalOf('comp', true, rate(5, 10))], 'comp')).toBeDefined()
  })

  it('heldRate relabels the first ban as series', () => {
    expect(heldRate(evalOf('veto_first_ban', true, rate(1, 2)), rate(1, 2)).unit).toBe('series')
    expect(heldRate(evalOf('comp', true, rate(1, 2)), rate(1, 2)).unit).toBe('rounds')
  })

  it('heldRows drops hidden and empty rows and kinds not listed', () => {
    const rows = [
      evalOf('comp', true, rate(1, 2)),
      evalOf('comp', true, rate(0, 0)),
      evalOf('other', true, rate(1, 2)),
      evalOf('comp', true, rate(1, 2, { hidden: true })),
    ]
    expect(heldRows(rows)).toHaveLength(1)
  })

  it('heldNote lists what held, or says none did', () => {
    expect(heldNote(heldNotes([note('habit.comp', false)]))).toMatch(/None held\.$/)
    expect(heldNote(heldNotes([note('habit.trade.defender', true)]))).toMatch(
      /Held: .* on defence\.$/,
    )
  })
})
