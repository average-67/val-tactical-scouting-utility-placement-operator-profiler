import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'

vi.mock('@/components/shared/pictures/player-flag', () => ({ PlayerFlag: () => null }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children?: ReactNode }) => <a href="/">{children}</a>,
}))
vi.mock('@/hooks/data/use-lineup', async () => (await import('../../helpers/lineup-mock')).everyone)
vi.mock('@/hooks/address/use-links', () => ({ useLinks: () => ({ player: () => ({}) }) }))

import type { Fought } from '@/components/players/fights/fights-data'
import { ScoreboardBlock } from '@/components/players/fights/players-fights'

const share = (count: number, total = 100) => ({ count, total })
const player = (name: string, kills: number) =>
  ({
    name,
    agents: [],
    guns: [],
    maps: [{ won: share(5, 10) }],
    totals: { maps: 20, kills: 2 * kills, deaths: 20, assists: 10, orbs: 3 },
    sides: [],
    fights: {
      kills,
      deaths: 10,
      assists: 5,
      damage: 1000,
      rounds: 100,
      kast: share(70),
      head: share(20),
      first_kills: share(10),
      first_deaths: share(10),
      clutches: share(0, 0),
      survived: share(1),
    },
  }) as unknown as Fought

const names = () => screen.getAllByRole('link').map((b) => b.textContent!.trim())

it('sorts by a column, and turns round on a second press', () => {
  render(<ScoreboardBlock players={[player('low', 5), player('high', 30)]} />)
  expect(names()).toEqual(['high', 'low'])
  fireEvent.click(screen.getByRole('button', { name: /^K\/D/ }))
  expect(names()).toEqual(['low', 'high'])
  expect(screen.getByRole('columnheader', { name: /^K\/D/ }).getAttribute('aria-sort')).toBe(
    'ascending',
  )
})
