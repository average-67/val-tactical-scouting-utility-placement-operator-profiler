import { describe, expect, it } from 'vitest'
import type { HabitNote } from '@/lib/stats/habits'
import { num, sample } from '@/components/accuracy/accuracy-notes'

describe('accuracy notes', () => {
  it('rounds scores to two places and dashes a missing one', () => {
    expect(num(null)).toBe('—')
    expect(num(0.1234)).toBe('0.12')
    expect(num(-0.001)).toBe('0.00')
  })
  it('counts maps and teams', () => {
    expect(sample({ maps: 1234, teams: 9 } as HabitNote)).toBe('1,234 maps, 9 teams')
  })
})
