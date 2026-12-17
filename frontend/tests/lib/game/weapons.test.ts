import { describe, expect, it } from 'vitest'
import { MIN_HELD, WEAPONS } from '@/lib/game/weapons'

describe('weapons', () => {
  it('lists the five weapons and the held floor', () => {
    expect(WEAPONS).toEqual(['operator', 'outlaw', 'odin', 'judge', 'marshal'])
    expect(MIN_HELD).toBe(8)
  })
})
