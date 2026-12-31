import type { ReactNode } from 'react'
import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Player } from '@/api/generated'
import { AgentPools } from '@/components/players/agent-pools'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children?: ReactNode }) => <a href={to}>{children}</a>,
}))
vi.mock('@/hooks/data/use-lineup', async () => (await import('../../helpers/lineup-mock')).everyone)
vi.mock('@/hooks/address/use-links', () => ({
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
vi.mock('@/components/shared/pictures/player-flag', () => ({ PlayerFlag: () => null }))

const player = (name: string, agents: [string, number][]): Player => ({
  name,
  played: { count: 121, total: 130 },
  agents: agents.map(([agent, count]) => ({
    agent,
    games: { count, total: 121 },
    won: { count: 0, total: count },
    kills: 0,
    deaths: 0,
  })),
  totals: { maps: 121, kills: 2057, deaths: 1815, assists: 605, orbs: 90 },
  rounds: 0,
  operator_survival: null,
  league_operator_survival: null,
  lurks: null,
  fights: null,
  sides: [],
  maps: [],
  guns: [],
  weapon_kills: [
    { weapon: 'vandal', kills: { count: 1234, total: 2057 } },
    { weapon: 'ability', kills: { count: 100, total: 2057 } },
  ],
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
  expect(screen.getAllByText('(121/130 maps)')).toHaveLength(2)
  expect(screen.getByText(/^66%/).textContent).toBe('66% (80/121 maps)')
  expect(screen.getByRole('link', { name: 'MaKo' }).getAttribute('href')).toBe('player/MaKo/')
  expect(screen.getByRole('link', { name: 'Brimstone' }).getAttribute('href')).toBe(
    'agent/brimstone',
  )
})

it('shows the kills, deaths and assists of every map, and the guns they kill with', () => {
  render(<AgentPools players={[player('Texture', [['jett', 80]])]} />)
  expect(screen.getByText('17.0 / 15.0 / 5.0')).toBeTruthy()
  const guns = screen.getByRole('list', { name: 'Guns of Texture' })
  expect(guns.textContent).toBe('60% (1,234/2,057 kills)')
})
