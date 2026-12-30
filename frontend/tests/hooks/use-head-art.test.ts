import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

const at = vi.hoisted(() => ({
  page: 'utility',
  picked: {} as Record<string, string>,
  vs: undefined as string | undefined,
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

beforeEach(() => {
  at.page = 'utility'
  at.picked = {}
  at.vs = undefined
})

it('cuts the banner into the maps of the team, the most played on the right', () => {
  expect(art().slices?.map((s) => s.tip)).toEqual([
    'Bind\nWon: 50% (5/10 maps)',
    'Lotus\nWon: 50% (15/30 maps)',
  ])
})

it('shows the agent of each player on Players', () => {
  at.page = 'players'
  expect(art().slices?.map((s) => s.tip)).toEqual(['Jett\nP: won 50% (6/12 maps)'])
})

it('a picked map fills the banner', () => {
  at.picked = { map: 'lotus' }
  expect(art().pictures).toHaveLength(1)
})

it('tells the record of both teams where a page is about both', () => {
  at.page = 'matchup'
  at.vs = 'b'
  expect(art().slices?.map((s) => s.tip)).toEqual([
    'Bind\nA: won 50% (5/10 maps)\nB: won 50% (4/8 maps)',
    'Lotus\nA: won 50% (15/30 maps)\nB: has not played it',
  ])
})
