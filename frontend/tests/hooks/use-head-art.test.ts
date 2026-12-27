import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

const at = vi.hoisted(() => ({
  page: 'utility',
  picked: {} as Record<string, string>,
  vs: undefined as string | undefined,
}))
const navigate = vi.hoisted(() => vi.fn())
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
}))
vi.mock('@/hooks/use-teams', () => ({
  useScouting: () => ({ slug: 'a', window: 'all', search: { vs: at.vs } }),
  useTeamList: () => ({ name: (s: string) => s.toUpperCase() }),
  useTab: () => at.page,
}))
vi.mock('@/hooks/use-head-pick', () => ({ useHeadPick: () => at.picked }))
const ok = (data: unknown) => ({ data: { status: 200, data }, isPending: false })
const map = (name: string, total: number) => ({ map: name, maps: { count: total / 2, total } })
vi.mock('@/api/generated', async (real) => ({
  ...(await real<object>()),
  useOverview: (team: string) => {
    if (!team) return { isPending: true }
    return ok({
      maps:
        team === 'a' ? [map('bind', 10), map('lotus', 30), map('new-map', 20)] : [map('bind', 8)],
    })
  },
  usePlayers: () =>
    ok({ players: [{ name: 'P', agents: [{ agent: 'jett', won: { count: 6, total: 12 } }] }] }),
}))

import { useHeadArt } from '@/hooks/use-head-art'

const art = () => renderHook(useHeadArt).result.current!
const search = () => navigate.mock.lastCall![0].search({ window: 'all', map: 'bind' })

beforeEach(() => {
  at.page = 'utility'
  at.picked = {}
  at.vs = undefined
})

it('cuts the banner into the maps of the team, the most played on the right', () => {
  expect(art().slices?.map((s) => s.tip)).toEqual([
    'Bind, won 50% (5 of 10 maps)',
    'Lotus, won 50% (15 of 30 maps)',
  ])
  art().onPick?.('lotus')
  expect(search()).toEqual({ window: 'all', map: 'lotus' })
})

it('shows the agent of each player on Players, and picks the player', () => {
  at.page = 'players'
  expect(art().slices?.map((s) => s.tip)).toEqual(['P: Jett, won 50% (6 of 12 maps)'])
  art().onPick?.('P')
  expect(search()).toEqual({ window: 'all', map: 'bind', player: 'P' })
})

it('a picked map fills the banner, and a click clears the map', () => {
  at.picked = { map: 'lotus' }
  expect(art().pictures).toHaveLength(1)
  art().onPick?.()
  expect(search().map).toBeUndefined()
})

it('tells the record of both teams where a page is about both', () => {
  at.page = 'veto'
  at.vs = 'b'
  expect(art().slices?.map((s) => s.tip)).toEqual([
    'Bind: A won 50% (5 of 10 maps), B won 50% (4 of 8 maps)',
    'Lotus: A won 50% (15 of 30 maps), B has not played it',
  ])
})

it('a page without a map filter has nothing to pick', () => {
  at.page = 'economy'
  expect(art().onPick).toBeUndefined()
})
