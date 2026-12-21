import { describe, expect, it } from 'vitest'
import { isRateTest, kindWeapon, rateSample, tally } from '@/components/accuracy/accuracy-data'
import type { AccuracyRow } from '@/lib/stats/shapes'

const row = (result: AccuracyRow['result'], ours: AccuracyRow['ours'] = null): AccuracyRow =>
  ({ kind: 'comp', result, better: result === 'holds_up', ours, guess: ours }) as AccuracyRow

describe('accuracy data', () => {
  it('counts calls by result', () => {
    const t = tally([row('holds_up'), row('holds_up'), row('record_only'), row('too_few_games')])
    expect(t).toEqual({ held: 2, record: 1, tooFew: 1, all: 4 })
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
  it('names the sample of a rate test in maps, else teams', () => {
    const base = row('holds_up')
    expect(rateSample({ ...base, maps: 1743, teams: 44 })).toBe('1,743 maps')
    expect(rateSample({ ...base, maps: null, teams: 27 })).toBe('27 teams')
    expect(rateSample({ ...base, series: 152 })).toBe('152 series')
    expect(rateSample(base)).toBeUndefined()
  })
})
