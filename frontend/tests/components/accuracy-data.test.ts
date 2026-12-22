import { describe, expect, it } from 'vitest'
import {
  isRateTest,
  kindWeapon,
  rateSample,
  shown,
  tabOfKind,
  verdictOf,
} from '@/components/accuracy/accuracy-data'
import type { AccuracyRow } from '@/lib/stats/shapes'

const row = (result: AccuracyRow['result'], ours: AccuracyRow['ours'] = null): AccuracyRow =>
  ({ kind: 'comp', result, better: result === 'holds_up', ours, guess: ours }) as AccuracyRow

describe('accuracy data', () => {
  it('puts a call on its tab', () => {
    expect(tabOfKind('veto_pick')).toBe('maps')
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
    expect(verdictOf(row('record_only', { count: 5, total: 10 })).text).toBe(
      'About the same as a guess',
    )
    const up = { ...row('record_only', { count: 8, total: 10 }), guess: { count: 5, total: 10 } }
    expect(verdictOf(up).text).toBe('Not clearly better than a guess')
    const worse = { ...row('record_only', { count: 1, total: 10 }), guess: { count: 5, total: 10 } }
    expect(verdictOf(worse).text).toBe('Worse than a guess')
  })
  it('names a weapon only for weapon kinds', () => {
    expect(kindWeapon('operator_hold')).toBe('operator')
    expect(kindWeapon('outlaw_holder_agent')).toBe('outlaw')
    expect(kindWeapon('comp')).toBeUndefined()
  })
  it('flags rate tests', () => {
    expect(isRateTest(row('holds_up'))).toBe(true)
    expect(isRateTest(row('holds_up', { count: 3, total: 9 }))).toBe(false)
  })
  it('names the sample of a rate test in maps, teams or series', () => {
    const base = row('holds_up')
    expect(rateSample({ ...base, sample: 1743, sample_unit: 'games' })).toBe('1,743 maps')
    expect(rateSample({ ...base, sample: 27, sample_unit: 'teams' })).toBe('27 teams')
    expect(rateSample({ ...base, sample: 152, sample_unit: 'series' })).toBe('152 series')
    expect(rateSample(base)).toBeUndefined()
  })
})
