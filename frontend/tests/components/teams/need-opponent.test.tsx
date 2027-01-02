import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NeedOpponent } from '@/components/teams/need-opponent'

const state = vi.hoisted(() => ({
  navigate: vi.fn(),
  cameBack: false,
  from: undefined as string | undefined,
  status: 200,
  mine: 'g2' as string | undefined,
  team: 'c9',
}))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
  useMatch: () => ({ fullPath: '/teams/$team/report' }),
  useNavigate: (options?: { from?: string }) => {
    state.from = options?.from
    return state.navigate
  },
}))
vi.mock('@/api/generated', () => ({ useFilterValues: () => ({ data: undefined }) }))
vi.mock('@/lib/app/kept/kept', () => ({
  keep: () => undefined,
  keptHere: (name: string) => (name === 'opponent list' ? state.cameBack : undefined),
}))
vi.mock('@/lib/nav/carry', () => ({
  rememberMyTeam: vi.fn(),
  useMyTeam: () => state.mine,
}))
vi.mock('@/hooks/address/page-scope', () => ({
  useOpponentMaps: () => ({
    ready: true,
    verified: state.status === 200,
    window: undefined,
    maps: new Map(),
  }),
}))
vi.mock('@/components/teams/team-list', () => ({
  TeamList: ({ teams }: { teams: { slug: string }[] }) => (
    <ul>
      {teams.map((t) => (
        <li key={t.slug}>{t.slug}</li>
      ))}
    </ul>
  ),
}))
vi.mock('@/hooks/data/use-likely', () => ({ useLikely: () => [] }))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamOption: () => undefined,
  useRouteTeam: () => state.team,
  usePageSearch: () => ({}),
  useTeamList: () => ({
    name: (slug: string) => slug,
    options: ['g2', 'cloud9'].map((slug) => ({ slug, name: slug, tag: slug, sub: '', group: 'x' })),
  }),
}))

beforeEach(() => {
  state.navigate.mockClear()
  state.cameBack = false
  state.mine = 'g2'
  state.team = 'c9'
})

describe('NeedOpponent', () => {
  it('fills the remembered team in after a 200', () => {
    state.status = 200
    render(<NeedOpponent />)
    expect(state.navigate).toHaveBeenCalledTimes(1)
  })

  it('shows the list and fills nothing in after a 429', () => {
    state.status = 429
    render(<NeedOpponent />)
    expect(screen.getByText('g2')).toBeTruthy()
    expect(state.navigate).not.toHaveBeenCalled()
  })

  it('keeps to its own page when another link was clicked just before', () => {
    render(<NeedOpponent />)
    expect(state.from).toBe('/teams/$team/report')
  })

  it('preselects nobody when no team is remembered', () => {
    state.status = 200
    state.mine = undefined
    render(<NeedOpponent />)
    expect(state.navigate).not.toHaveBeenCalled()
  })

  it('preselects nothing and leaves Cloud9 out when scouting Cloud9', () => {
    state.status = 200
    state.mine = undefined
    state.team = 'cloud9'
    render(<NeedOpponent />)
    expect(state.navigate).not.toHaveBeenCalled()
    const teams = within(screen.getByRole('region', { name: 'Choose the other team' }))
    expect(teams.queryByText('cloud9')).toBeNull()
  })

  it('preselects nothing after the choice was cleared', () => {
    state.status = 200
    state.mine = ''
    render(<NeedOpponent />)
    expect(state.navigate).not.toHaveBeenCalled()
  })

  it('stays a list to pick from when Back returns to it', () => {
    state.cameBack = true
    render(<NeedOpponent />)
    expect(state.navigate).not.toHaveBeenCalled()
  })
})
