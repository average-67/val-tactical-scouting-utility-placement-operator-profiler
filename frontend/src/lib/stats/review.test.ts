import { describe, expect, it } from 'vitest'
import type { ReviewLine } from '@/api/generated'
import { makeRate } from '@/lib/stats/rate'
import { byMap, reviewLead, spotsNote } from './review'

const lines = (n: number) => makeRate(0, n, 'lines')

describe('reviewLead', () => {
  it('gives no verdict on a thin count', () => {
    expect(reviewLead(makeRate(5, 6, 'lines'), makeRate(2, 6, 'lines'), 'G2')).toBe(
      "Against G2, 5/6 known spots showed up. The league's rates would have guessed 2/6.",
    )
  })
  it('sets the count against the league', () => {
    expect(reviewLead(makeRate(9, 12, 'lines'), makeRate(4, 12, 'lines'), 'G2')).toMatch(
      /More than the league guessed\.$/,
    )
    expect(reviewLead(makeRate(3, 12, 'lines'), makeRate(4, 12, 'lines'), 'G2')).toMatch(
      /Fewer than the league guessed\.$/,
    )
  })
  it('names hidden and empty counts', () => {
    expect(reviewLead({ ...lines(0), hidden: true }, lines(0), 'G2')).toBe(
      'hidden: too few games to publish',
    )
    expect(reviewLead(lines(0), lines(0), 'G2')).toBe(
      'No spot was known before the series against G2.',
    )
    expect(spotsNote(lines(0))).toBe('no known spots')
  })
})

describe('byMap', () => {
  it('groups lines by map in their order', () => {
    const line = (map: string, cell: number) => ({ map, cell }) as ReviewLine
    expect(byMap([line('ascent', 1), line('bind', 2), line('ascent', 3)])).toEqual([
      ['ascent', [line('ascent', 1), line('ascent', 3)]],
      ['bind', [line('bind', 2)]],
    ])
  })
})
