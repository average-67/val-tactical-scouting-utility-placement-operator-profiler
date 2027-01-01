import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { totalsOf } from '../../helpers/totals'
import type { OverviewOut, Player } from '@/api/generated'
import { Openings, Players, Rounds } from '@/components/dash/widgets'

const share = { count: 9, total: 18 }

type LinkProps = { to: string; search?: object; children?: ReactNode }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, search, children }: LinkProps) => (
    <a href={`${to} ${JSON.stringify(search)}`}>{children}</a>
  ),
}))
vi.mock('@/hooks/address/use-links', () => ({
  useLinks: () => ({ gun: () => undefined, player: () => undefined }),
}))
const player = (name: string, kills: number) =>
  ({
    name,
    fights: null,
    agents: [],
    maps: [],
    totals: totalsOf({ kills, multikills: [{ kills: 2, rounds: { count: 15, total: 100 } }] }),
  }) as unknown as Player

vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useOperator: () => ({ data: undefined }),
  usePlayers: () => ({
    data: { status: 200, data: { players: [player('OXY', 188), player('Jackk', 123)] } },
  }),
  usePlayerPlaces: () => ({ data: undefined }),
}))

const o = {
  pistol: { pistol: share, conversion: share, bonus: share },
  buy_style: [{ buy: 'full', league_won: { count: 560, total: 1000 } }],
  economy: [{ buy: 'full', won: share }],
} as unknown as OverviewOut

it('opens Economy on the games its numbers were counted from', () => {
  render(<Rounds o={o} team="c9" window="2025" />)
  const links = screen.getAllByRole('link').map((a) => a.getAttribute('href'))
  expect(links).toEqual(Array(3).fill('/teams/$team/economy {"window":"2025"}'))
})

it('shows the fights of a player without round detail, over every map', () => {
  render(<Players team="c9" window="all" />)
  expect(screen.getByText('Jackk')).toBeTruthy()
  expect(screen.getByText('12')).toBeTruthy()
})

it('prints the league beside the full buys', () => {
  render(<Rounds o={o} team="c9" window="2025" />)
  const tile = screen.getByText('Full buys won').closest('dt')?.parentElement
  expect(tile?.textContent).toContain('56%')
})

it('compares all five on what every match has when one has no round detail', () => {
  render(<Openings team="c9" window="all" />)
  expect(screen.getByRole('heading', { name: /Kills and survival/ })).toBeTruthy()
  expect(screen.getByText('OXY')).toBeTruthy()
  expect(screen.getByText('Jackk')).toBeTruthy()
  expect(screen.getAllByText('30%')).toHaveLength(2)
})
