import { describe, expect, it } from 'vitest'
import { teamFromPath, pickTarget } from '@/lib/nav/nav'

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

it('pickTarget drops the window and an opponent that is the picked team', () => {
  expect(pickTarget('b', 'players', { window: '2025', vs: 'b', map: 'bind' }).search).toEqual({
    map: 'bind',
  })
  expect(pickTarget('b', undefined, { window: '2025', vs: 'c' }).search).toEqual({ vs: 'c' })
})
