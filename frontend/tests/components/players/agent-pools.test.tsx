import type { ReactNode } from 'react'
import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Player } from '@/api/generated'
import { AgentPools } from '@/components/players/agent-pools'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children?: ReactNode }) => <a href={to}>{children}</a>,
}))
vi.mock('@/hooks/use-lineup', async () => (await import('../lineup-mock')).everyone)
vi.mock('@/hooks/use-links', () => ({
  useLinks: () =>
    new Proxy(
      {},
      {
        get:
          (_, kind: string) =>
          (...at: string[]) => ({ to: [kind, ...at].join('/') }),
      },
    ),
}))
vi.mock('@/components/shared/player-flag', () => ({ PlayerFlag: () => null }))

const player = (name: string, agents: [string, number][]): Player => ({
  name,
  played: { count: 121, total: 130 },
  agents: agents.map(([agent, count]) => ({
    agent,
    games: { count, total: 121 },
    won: null,
    fights: null,
  })),
  rounds: 0,
  opening: { count: 0, total: 0 },
  operator_survival: null,
  league_operator_survival: null,
  lurks: null,
  fights: null,
  sides: [],
  maps: [],
  guns: [],
  weapon_kills: [],
  trades: [],
  big_rounds: null,
  utility: null,
})

it('shows how often each player played each agent, with the maps behind it', () => {
  render(
    <AgentPools
      players={[
        player('MaKo', [
          ['omen', 80],
          ['brimstone', 20],
        ]),
        player('New', []),
      ]}
    />,
  )
  expect(screen.getByRole('heading', { name: 'MaKo' })).toBeTruthy()
  expect(screen.getAllByText('121/130 maps')).toHaveLength(2)
  expect(screen.getByText('(80/121)').parentElement?.textContent).toBe('66% (80/121)')
  expect(screen.getByRole('link', { name: 'MaKo' }).getAttribute('href')).toBe('player/MaKo/')
  expect(screen.getByRole('link', { name: 'Brimstone' }).getAttribute('href')).toBe(
    'agent/brimstone',
  )
})
