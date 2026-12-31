import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useUnknown } from '@/hooks/address/use-unknown'

const here = vi.hoisted(() => ({ path: '', search: {}, list: [{ slug: 'nrg' }] }))
vi.mock('@tanstack/react-router', () => ({
  useLocation: ({ select }: { select: (l: { pathname: string }) => unknown }) =>
    select({ pathname: here.path }),
}))
vi.mock('@/hooks/data/use-teams', () => ({
  usePageSearch: () => here.search,
  useRouteTeam: () => 'c9',
  useTeamList: () => ({ list: here.list }),
}))

const on = (page: string, search: object) => {
  Object.assign(here, { path: `/teams/c9${page}`, search })
  return renderHook(useUnknown).result.current
}

beforeEach(() => {
  here.list = [{ slug: 'nrg' }]
})

it('names an opponent of the address that the data does not have', () => {
  const nobody = { code: 'opponent_not_found', params: { opponent: 'nobody' } }
  expect(on('/matchup', { vs: 'nobody' })).toEqual(nobody)
  expect(on('/utility', { against: 'nobody' })).toEqual(nobody)
  expect(on('/matchup', { vs: 'nrg' })).toBeUndefined()
})

it('takes no team as its own opponent', () => {
  const same = { code: 'same_team', params: { opponent: 'c9' } }
  expect(on('/matchup', { vs: 'c9' })).toEqual(same)
  expect(on('', { vs: 'c9' })).toEqual(same)
})

it('names a map of the address that the data does not have', () => {
  expect(on('', { map: 'nowhere' })).toEqual({ code: 'map_not_found', params: { map: 'nowhere' } })
  expect(on('/habits', { map: 'haven' })).toBeUndefined()
})

it('leaves alone what the page does not read, and waits for the teams', () => {
  expect(on('/economy', { vs: 'nobody', map: 'nowhere' })).toBeUndefined()
  here.list = []
  expect(on('/matchup', { vs: 'nobody' })).toBeUndefined()
})
