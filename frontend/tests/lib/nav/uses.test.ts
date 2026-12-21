import { describe, expect, it } from 'vitest'
import { tabOf, USES, usesLine } from '@/lib/nav/nav'

describe('what a tab does with the sidebar choices', () => {
  it('names the tab of a nav target or a path', () => {
    expect(tabOf('/teams/$team')).toBe('start')
    expect(tabOf('/teams/cloud9/')).toBe('start')
    expect(tabOf('/teams/$team/operator')).toBe('operator')
    expect(tabOf('/teams/cloud9/map')).toBeUndefined()
  })

  it('says it in one plain line', () => {
    expect(usesLine(USES.operator)).toBe('Needs a map')
    expect(usesLine(USES.matchup)).toBe('Needs the opponent')
    expect(usesLine(USES.counters)).toBe('Uses the opponent')
    expect(usesLine(USES.overview)).toBe('Counts every map and opponent')
    expect(usesLine({ map: 'uses', vs: 'needs' })).toBe('Uses the map and needs the opponent')
  })
})
