import { describe, expect, it } from 'vitest'
import { isApi, ScoutClient, teamsOf } from './query'

describe('teamsOf', () => {
  it('names the team in the path and the opponent in the query', () => {
    expect(teamsOf(['/api/teams/a/draft-habits', { window: 'all', opponent: 'b' }])).toBe('a|b|')
    expect(teamsOf(['/api/teams/a/draft-habits', { window: '2026' }])).toBe('a||')
  })

  it('tells two champions or two outside answers apart', () => {
    expect(teamsOf(['/api/champions/Ahri/lanes', { role: 'mid' }])).not.toBe(teamsOf(['/api/champions/Azir/lanes', { role: 'mid' }]))
    expect(teamsOf(['ddragon-champion', 'Ahri'])).not.toBe(teamsOf(['ddragon-champion', 'Azir']))
  })
})

describe('isApi', () => {
  it('tells this app’s API from an outside host', () => {
    expect(isApi(['/api/teams/a/players'])).toBe(true)
    expect(isApi(['ddragon-champion', 'Ahri'])).toBe(false)
  })
})

describe('ScoutClient placeholder', () => {
  const placeholder = (key: unknown[]) => new ScoutClient().defaultQueryOptions({ queryKey: key }).placeholderData as (prev: unknown, q?: { queryKey: unknown[] }) => unknown

  it('keeps the last answer while a filter of the same team changes', () => {
    const keep = placeholder(['/api/teams/a/players', { window: '2026' }])
    expect(keep('old', { queryKey: ['/api/teams/a/players', { window: 'all' }] })).toBe('old')
  })

  it('drops it when the team or the opponent changes', () => {
    expect(placeholder(['/api/teams/b/players', { window: 'all' }])('old', { queryKey: ['/api/teams/a/players', { window: 'all' }] })).toBeUndefined()
    expect(placeholder(['/api/teams/a/sheet', { opponent: 'c' }])('old', { queryKey: ['/api/teams/a/sheet', { opponent: 'b' }] })).toBeUndefined()
  })
})
