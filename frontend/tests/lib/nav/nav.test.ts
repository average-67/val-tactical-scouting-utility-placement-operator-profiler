import { describe, expect, it } from 'vitest'
import { NAV, navOf, needsDetail, pickTarget, tabOf, teamFromPath, USES } from '@/lib/nav/nav'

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

it('pickTarget keeps the opponent, unless it is the picked team', () => {
  expect(pickTarget('b', 'players', { vs: 'b' }).search).toEqual({})
  expect(pickTarget('b', undefined, { vs: 'c' }).search).toEqual({ vs: 'c' })
})

it('pickTarget opens Start from a match, since the picked team did not play it', () => {
  const { to, search } = pickTarget('b', 'match', { vs: 'c' })
  expect(to).toBe('/teams/$team')
  expect(search).toEqual({ vs: 'c' })
})

it('asks for the opponent on the first page about it, and on no page of the team', () => {
  const needs = (group: string) =>
    NAV.find((g) => g.group === group)!.items.map((t) => USES[tabOf(t.to)!].vs === 'needs')
  expect(needs('Next opponent')[0]).toBe(true)
  expect(needs('Team')).not.toContain(true)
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
