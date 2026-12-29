import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Player } from '@/api/generated'
import { AgentPools } from '@/components/players/agent-pools'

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
  expect(screen.getByText('Brimstone')).toBeTruthy()
})
