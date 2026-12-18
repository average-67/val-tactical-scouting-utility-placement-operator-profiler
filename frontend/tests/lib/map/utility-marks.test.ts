import { describe, expect, it } from 'vitest'
import { utilityMarks } from '@/lib/map/utility-marks'

describe('utilityMarks', () => {
  it('groups cells by place and side, biggest ability first', () => {
    const marks = utilityMarks([
      { u: 0.1, v: 0.2, side: 'attacker', ability: 'smoke', count: 2 },
      { u: 0.1, v: 0.2, side: 'attacker', ability: 'flash', count: 5 },
      { u: 0.1, v: 0.2, side: 'defender', ability: 'smoke', count: 1 },
      { u: 0.1, v: 0.2, side: 'attacker', ability: 'smoke', count: 4 },
    ])
    expect(marks).toEqual([
      {
        id: '0.1,0.2,attacker',
        u: 0.1,
        v: 0.2,
        side: 'attacker',
        weight: 11,
        abilities: [
          ['smoke', 6],
          ['flash', 5],
        ],
      },
      {
        id: '0.1,0.2,defender',
        u: 0.1,
        v: 0.2,
        side: 'defender',
        weight: 1,
        abilities: [['smoke', 1]],
      },
    ])
  })
})
