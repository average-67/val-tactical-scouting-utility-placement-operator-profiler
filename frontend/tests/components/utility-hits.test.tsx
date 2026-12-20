import { describe, expect, it } from 'vitest'
import type { HitCell } from '@/api/generated'
import { hitAbilities, hitPoints } from '@/components/utility/utility-hits'
import { angleArrows } from '@/components/operator/operator-angles'
import { spotArrows } from '@/components/spots/spot-arrows'

const hit = (ability: string, cell: number, count: number): HitCell => ({
  ability,
  cell,
  side: 'attacker',
  rounds: { count, total: 20 },
})

describe('hit layer', () => {
  it('lists the abilities by rounds with a hit', () => {
    expect(hitAbilities([hit('a', 1, 2), hit('b', 2, 5), hit('a', 3, 2)])).toEqual(['b', 'a'])
  })
  it('keeps the rounds share on each cell of the chosen ability', () => {
    const p = hitPoints([hit('a', 21, 4), hit('b', 2, 5)], 'a', 20)
    expect(p).toHaveLength(1)
    expect(p[0].rate).toEqual({ count: 4, total: 20 })
    expect(p[0].u).toBeCloseTo(1.5 / 20)
  })
})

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
