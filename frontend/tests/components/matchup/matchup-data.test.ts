import { describe, expect, it } from 'vitest'
import type { MatchupOut } from '@/api/generated'
import { mapPairs, shownOf, sideMapOf } from '@/components/matchup/matchup-data'

describe('matchup data', () => {
  it('keeps a picked map only while it is offered', () => {
    expect(shownOf('bind', ['ascent', 'bind'])).toBe('bind')
    expect(shownOf('lotus', ['ascent', 'bind'])).toBe('ascent')
    expect(shownOf(undefined, [])).toBeUndefined()
  })
  it('falls back to a counter map both teams played, then to the first shared map', () => {
    expect(sideMapOf(undefined, ['ascent', 'bind'], ['bind'])).toBe('bind')
    expect(sideMapOf('lotus', ['ascent', 'bind'], ['icebox'])).toBe('ascent')
    expect(sideMapOf('bind', ['ascent', 'bind'], [])).toBe('bind')
  })
  it('pairs each of our maps with the other team on the same map', () => {
    const m = {
      team: { maps: [{ map: 'ascent' }, { map: 'bind' }] },
      opponent: { maps: [{ map: 'bind' }] },
    } as unknown as MatchupOut
    expect(mapPairs(m).map((p) => [p.map, !!p.o])).toEqual([
      ['ascent', false],
      ['bind', true],
    ])
  })
})
