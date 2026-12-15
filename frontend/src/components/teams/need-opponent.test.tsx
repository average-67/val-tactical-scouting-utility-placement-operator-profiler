import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NeedOpponent } from './need-opponent'

const state = vi.hoisted(() => ({ navigate: vi.fn(), status: 200 }))

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => state.navigate }))
vi.mock('@/lib/teams/my-team', () => ({
  NOT_IN_DATA: 'none',
  YOURS: 'Which team are you?',
  rememberMyTeam: vi.fn(),
  useMyTeam: () => 'g2',
}))
vi.mock('@/lib/teams/team-dialog', () => ({ useTeamAsk: () => vi.fn() }))
vi.mock('@/hooks/page-scope', () => ({
  useYourTeamOff: () => ({
    off: () => undefined,
    ready: true,
    verified: state.status === 200,
    window: undefined,
    maps: new Map(),
  }),
}))
vi.mock('./team-list', () => ({
  TeamList: ({ teams }: { teams: { slug: string }[] }) => (
    <ul>
      {teams.map((t) => (
        <li key={t.slug}>{t.slug}</li>
      ))}
    </ul>
  ),
}))
vi.mock('@/hooks/use-teams', () => ({
  useRouteTeam: () => 'c9',
  usePageSearch: () => ({}),
  useTeamList: () => ({ options: [{ slug: 'g2', name: 'G2', tag: 'G2', sub: '', group: 'x' }] }),
}))

beforeEach(() => state.navigate.mockClear())

describe('NeedOpponent', () => {
  it('fills the remembered team in after a 200', () => {
    state.status = 200
    render(<NeedOpponent what="x" />)
    expect(state.navigate).toHaveBeenCalledTimes(1)
  })

  it('shows the list and fills nothing in after a 429', () => {
    state.status = 429
    render(<NeedOpponent what="x" />)
    expect(screen.getByText('g2')).toBeTruthy()
    expect(state.navigate).not.toHaveBeenCalled()
  })
})
