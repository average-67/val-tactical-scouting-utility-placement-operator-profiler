import { describe, expect, it } from 'vitest'
import { tabOf, USES } from '@/lib/nav/nav'

describe('what a tab does with the sidebar choices', () => {
  it('names the tab of a nav target or a path', () => {
    expect(tabOf('/teams/$team')).toBe('start')
    expect(tabOf('/teams/cloud9/')).toBe('start')
    expect(tabOf('/teams/$team/operator')).toBe('operator')
    expect(tabOf('/teams/cloud9/map')).toBeUndefined()
  })

  it('marks the tabs that need a map or an opponent', () => {
    expect(USES.operator).toEqual({ map: 'needs' })
    expect(USES.matchup).toEqual({ vs: 'needs' })
    expect(USES.overview).toEqual({})
  })
})
