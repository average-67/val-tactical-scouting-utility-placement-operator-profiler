import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'

vi.mock('@/hooks/address/use-place', () => ({ useCountry: () => undefined }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children?: ReactNode }) => <a href="/">{children}</a>,
}))
vi.mock('@/hooks/data/use-lineup', async () => (await import('../../helpers/lineup-mock')).everyone)
vi.mock('@/hooks/address/use-links', () => ({ useLinks: () => ({ player: () => ({}) }) }))

import type { Player } from '@/api/generated'
import { totalsOf } from '../../helpers/totals'
import type { Fought } from '@/components/players/fights/fights-data'
import { ScoreboardBlock } from '@/components/players/fights/players-fights'

const share = (count: number, total = 100) => ({ count, total })
const player = (name: string, kills: number) =>
  ({
    name,
    agents: [],
    guns: [],
    maps: [],
    totals: totalsOf({ kills, deaths: 10 }),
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

it('keeps a player without round detail, last in the columns they have no number for', () => {
  const plain = { ...player('plain', 50), fights: null } as Player
  render(<ScoreboardBlock players={[player('low', 5), plain, player('high', 30)]} />)
  const adr = screen.getByRole('button', { name: /^ADR/ })
  fireEvent.click(adr)
  expect(names().at(-1)).toBe('plain')
  fireEvent.click(adr)
  expect(names().at(-1)).toBe('plain')
  expect(screen.getAllByText('—')).toHaveLength(5)
})
