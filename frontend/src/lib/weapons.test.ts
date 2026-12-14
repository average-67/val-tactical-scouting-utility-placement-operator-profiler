import { describe, expect, it } from 'vitest'
import * as pickers from '@/components/scout/pickers'
import { MIN_HELD, useMapOrDefault, useWeaponRounds, WEAPONS } from './weapons'

describe('weapons', () => {
  it('lists the five weapons and the held floor', () => {
    expect(WEAPONS).toEqual(['operator', 'outlaw', 'odin', 'judge', 'marshal'])
    expect(MIN_HELD).toBe(8)
  })
  it('keeps the old picker names', () => {
    expect(pickers.WEAPONS).toBe(WEAPONS)
    expect(pickers.MIN_HELD).toBe(MIN_HELD)
    expect(pickers.useWeaponRounds).toBe(useWeaponRounds)
    expect(pickers.useMapOrDefault).toBe(useMapOrDefault)
  })
})
