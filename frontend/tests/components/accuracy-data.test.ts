import { describe, expect, it } from 'vitest'
import {
  callsOf,
  habitRows,
  shown,
  tabOfKind,
  unitOf,
  verdictOf,
} from '@/components/accuracy/accuracy-data'
import { testOf } from '@/components/accuracy/accuracy-copy'
import type { AccuracyRow } from '@/lib/stats/shapes'

const row = (result: AccuracyRow['result'], ours: AccuracyRow['ours'] = null): AccuracyRow =>
  ({ kind: 'comp', result, better: result === 'holds_up', ours, guess: ours }) as AccuracyRow

describe('accuracy data', () => {
  it('puts a call on its tab', () => {
    expect(tabOfKind('veto_pick')).toBe('matchup')
    expect(tabOfKind('comp')).toBe('maps')
    expect(tabOfKind('operator_hold')).toBe('weapons')
    expect(tabOfKind('spots_own')).toBe('utility')
  })
  it('hides untestable and removed calls', () => {
    expect(shown(row('too_few_games'))).toBe(false)
    expect(shown({ ...row('holds_up'), kind: 'self_scout_utility' })).toBe(false)
    expect(shown({ ...row('holds_up'), kind: 'operator_kill_angle' })).toBe(false)
    expect(shown(row('holds_up'))).toBe(true)
  })
  it('words the verdict', () => {
    expect(verdictOf(row('holds_up', { count: 5, total: 10 })).text).toBe('Better than a guess')
    expect(verdictOf(row('record_only', { count: 5, total: 10 })).text).toBe('Same as a guess')
    const up = { ...row('record_only', { count: 8, total: 10 }), guess: { count: 5, total: 10 } }
    expect(verdictOf(up).text).toBe('Better, but not proven')
    const worse = { ...row('record_only', { count: 1, total: 10 }), guess: { count: 5, total: 10 } }
    expect(verdictOf(worse).text).toBe('Worse than a guess')
  })
  it('calls a test without a count proven or not proven', () => {
    expect(verdictOf(row('holds_up')).text).toBe('Better than a guess')
    expect(verdictOf(row('record_only')).text).toBe('Not proven')
  })
  it('keeps a chance out of the calls', () => {
    const chance = { ...row('record_only'), kind: 'round_chance' }
    expect(verdictOf(chance).text).toBe('A chance, not a call')
    expect(callsOf([chance, row('record_only'), row('holds_up')]).map((r) => r.better)).toEqual([
      true,
      false,
    ])
  })
  it('reads a habit as a row of the Habits tab, with its side in the name', () => {
    const [found] = habitRows([{ habit: 'pace', side: 'attacker', result: 'holds_up' }])
    expect(tabOfKind(found.kind)).toBe('habits')
    expect(found.better).toBe(true)
    expect(testOf(found.kind).name).toBe('Early first kill, attack')
  })
  it('names what a test counted', () => {
    expect(unitOf(row('holds_up', { count: 3, total: 9 }), 'picks')).toBe('picks')
    expect(unitOf({ ...row('holds_up'), sample: 1743, sample_unit: 'games' }, 'spots')).toBe('maps')
    expect(unitOf({ ...row('holds_up'), sample: 27, sample_unit: 'teams' })).toBe('teams')
  })
})
