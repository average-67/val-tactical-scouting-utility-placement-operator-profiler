import { describe, expect, it } from 'vitest'
import { NAV, navOf, needsDetail, pickTarget, teamFromPath } from '@/lib/nav/nav'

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

it('pickTarget opens Start from a match, since the picked team did not play it', () => {
  const { to, search } = pickTarget('b', 'match', { match: 'k', matchOn: 'bind', vs: 'c' })
  expect(to).toBe('/teams/$team')
  expect(search).toEqual({ vs: 'c' })
})

describe('a team with results only', () => {
  const labels = (detail: boolean) => navOf(detail).flatMap((g) => g.items.map((t) => t.label))

  it('has no link to the pages about the play inside a game', () => {
    expect(labels(true)).toHaveLength(NAV.flatMap((g) => [...g.items]).length)
    expect(labels(false)).toEqual(
      expect.arrayContaining(['Start', 'Players', 'Maps', 'Match report']),
    )
    expect(labels(false)).not.toContain('Economy')
    expect(navOf(false).map((g) => g.group)).not.toContain('On the map')
  })

  it('knows such a page by its path', () => {
    expect(needsDetail('/teams/t1/economy')).toBe(true)
    expect(needsDetail('/teams/t1/players')).toBe(false)
    expect(needsDetail('/teams/t1')).toBe(false)
  })
})
