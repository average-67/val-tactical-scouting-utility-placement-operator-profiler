import { describe, expect, it } from 'vitest'
import { isApi, ScoutClient, staleUnlessOk, teamsOf } from '@/lib/query/query'

describe('teamsOf', () => {
  it('names the team in the path and the opponent in the query', () => {
    expect(teamsOf(['/api/teams/a/draft-habits', { window: 'all', opponent: 'b' }])).toBe('a|b||')
    expect(teamsOf(['/api/teams/a/draft-habits', { window: '2026' }])).toBe('a|||')
    expect(teamsOf(['/api/teams/a/filters', { window: '2026', map: 'ascent' }])).toBe('a|||ascent')
  })

  it('tells two champions or two outside answers apart', () => {
    expect(teamsOf(['/api/champions/Ahri/lanes', { role: 'mid' }])).not.toBe(
      teamsOf(['/api/champions/Azir/lanes', { role: 'mid' }]),
    )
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
  const placeholder = (key: unknown[]) =>
    new ScoutClient().defaultQueryOptions({ queryKey: key }).placeholderData as (
      prev: unknown,
      q?: { queryKey: unknown[] },
    ) => unknown

  it('keeps the filter choices while the window changes, so the controls stay', () => {
    const keep = placeholder(['/api/teams/a/filters', { window: '2026' }])
    expect(keep('old', { queryKey: ['/api/teams/a/filters', { window: 'all' }] })).toBe('old')
  })

  it('keeps an answer in place for the same page part, whatever its kind or window', () => {
    const keep = placeholder(['/api/teams/a/maps/kills', { window: '2026' }])
    expect(keep('old', { queryKey: ['/api/teams/a/maps/kills'] })).toBe('old')
    expect(keep('old', { queryKey: ['/api/teams/a/maps/wards'] })).toBe('old')
    expect(keep('old', { queryKey: ['/api/teams/a/players'] })).toBeUndefined()
    expect(placeholder(['/api/accuracy'])).toBeUndefined()
  })

  it('drops the choices when the team or the map changes', () => {
    const next = placeholder(['/api/teams/a/filters', { map: 'bind' }])
    expect(next('old', { queryKey: ['/api/teams/a/filters', { map: 'ascent' }] })).toBeUndefined()
    expect(next('old', { queryKey: ['/api/teams/b/filters', { map: 'bind' }] })).toBeUndefined()
  })

  it('holds no old answer for a query that is switched off', () => {
    const queryKey = ['/api/teams/a/replay/x']
    const off = new ScoutClient().defaultQueryOptions({ queryKey, enabled: false })
    expect(off.placeholderData).toBeUndefined()
  })
})

describe('ScoutClient key', () => {
  const keyOf = (key: unknown[]) =>
    new ScoutClient().defaultQueryOptions({ queryKey: key }).queryHash

  it('asks one question once, whether an unset param is absent or undefined', () => {
    const bare = keyOf(['/api/teams/a/filters'])
    expect(keyOf(['/api/teams/a/filters', { window: undefined }])).toBe(bare)
    expect(keyOf(['/api/teams/a/filters', { window: undefined, map: undefined }])).toBe(bare)
  })

  it('still tells a named window or map apart', () => {
    const bare = keyOf(['/api/teams/a/filters'])
    expect(keyOf(['/api/teams/a/filters', { window: 'all' }])).not.toBe(bare)
    expect(keyOf(['/api/teams/a/filters', { window: 'all', map: undefined }])).toBe(
      keyOf(['/api/teams/a/filters', { window: 'all' }]),
    )
  })
})

describe('staleUnlessOk', () => {
  const at = (data: unknown) => staleUnlessOk(300_000)({ state: { data } })

  it('keeps the time for a 200 and for data without a status', () => {
    expect(at({ status: 200, data: {} })).toBe(300_000)
    expect(at(undefined)).toBe(300_000)
    expect(at([1])).toBe(300_000)
  })

  it('gives 0 for a 429 or a 5xx, so a failure is asked again', () => {
    expect(at({ status: 429, data: {} })).toBe(0)
    expect(at({ status: 503, data: {} })).toBe(0)
  })

  it('keeps Infinity for a 200', () => {
    expect(staleUnlessOk(Infinity)({ state: { data: { status: 200 } } })).toBe(Infinity)
  })
})
