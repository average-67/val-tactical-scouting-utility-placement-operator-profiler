import { describe, expect, it } from 'vitest'
import { angleArrows } from '@/components/operator/operator-angles'
import { spotArrows } from '@/components/spots/spot-arrows'

describe('arrows from the answer', () => {
  it('draws an operator angle with its kills', () => {
    const [a] = angleArrows(
      [{ side: 'defender', from_cell: 0, to_cell: 5, kills: { count: 3, total: 9 }, series: 2 }],
      20,
      () => false,
      () => {},
    )
    expect(a.label).toBe('3/9')
    expect(a.to.u).toBeCloseTo(5.5 / 20)
  })
  it('draws an aim arrow and an estimated wall for a spot', () => {
    const spot = {
      cell: 0,
      ability: 'blaze',
      agent: 'phoenix',
      side: 'attacker',
      rounds: { count: 4, total: 10 },
      aim: {
        to_cell: 3,
        toward: null,
        steady: 0.95,
        within: { count: 4, total: 5 },
        league: null,
        wall: { from_cell: 0, end_cell: 6, length_m: 20, evidence: 'estimated' },
      },
    } as never
    const marks = spotArrows([spot], 20, () => false)
    expect(marks.map((m) => m.wall ?? false)).toEqual([false, true])
    expect(marks[0].title).toContain('4/5 casts')
  })
})
