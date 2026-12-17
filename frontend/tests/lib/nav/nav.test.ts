import { describe, expect, it } from 'vitest'
import { teamFromPath } from '@/lib/nav/nav'

describe('teamFromPath', () => {
  it('reads the team of a page path or an api key', () => {
    expect(teamFromPath('/teams/sentinels')).toBe('sentinels')
    expect(teamFromPath('/teams/sentinels/operator')).toBe('sentinels')
    expect(teamFromPath('/api/teams/a/filters')).toBe('a')
  })

  it('is undefined outside a team', () => {
    expect(teamFromPath('/teams')).toBeUndefined()
    expect(teamFromPath('/about')).toBeUndefined()
  })
})
