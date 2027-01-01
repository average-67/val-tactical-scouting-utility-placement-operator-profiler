import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import type { Player } from '@/api/generated'
import { PlayerGuns } from '@/components/players/player-card'

vi.mock('@tanstack/react-router', async (real) => ({
  ...(await real<object>()),
  Link: ({ children }: { children: ReactNode }) => <a href="#gun">{children}</a>,
}))
vi.mock('@/hooks/data/use-teams', () => ({
  useRouteTeam: () => 'cloud9',
  usePageSearch: () => ({ window: 'all' }),
}))
vi.mock('@/components/operator/guns/guns-data', () => ({
  playerGuns: () => [{ weapon: 'vandal', share: { count: 30, total: 60 } }],
}))
vi.mock('@/components/players/fights/fights-data', async (real) => ({
  ...(await real<object>()),
  gunsOf: () => [],
  specialPistols: () => [],
}))

const player = { name: 'OXY', weapon_kills: [] } as unknown as Player

it('links a gun to Weapons only when that page has it', () => {
  const guns = (linked: boolean) => <PlayerGuns p={player} styles={[]} linked={linked} />
  const { rerender } = render(guns(true))
  expect(screen.getByRole('link').textContent).toContain('Vandal')
  rerender(guns(false))
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.getByText('Vandal')).toBeTruthy()
  expect(screen.queryByText(/open it on Weapons/)).toBeNull()
})
