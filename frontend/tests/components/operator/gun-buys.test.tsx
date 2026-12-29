import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { GunWin } from '@/api/generated'

const state = vi.hoisted(() => ({ rows: [] as unknown[] }))

vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  usePlayers: () => ({ data: { status: 200, data: { gun_wins: state.rows } } }),
}))

import { GunBuys } from '@/components/operator/gun-buys'

afterEach(cleanup)

const gun = (weapon: string, buy: string, count: number, total = 100): GunWin => ({
  weapon,
  buy: buy as GunWin['buy'],
  held: { count, total },
  won: { count: 0, total: count },
  league_held: { count: 10, total: 100 },
  league_won: { count: 5, total: 10 },
})

const card = (title: string) => screen.getByRole('heading', { name: title }).closest('li')!

it('shows the most held guns of a force buy, a pistol among them', () => {
  state.rows = [
    gun('vandal', 'full', 60),
    ...['bulldog', 'stinger', 'sheriff', 'guardian', 'marshal'].map((w, i) =>
      gun(w, 'half', 30 - i),
    ),
  ]
  render(<GunBuys team="cloud9" />)
  const lines = within(card('Force buy'))
    .getAllByRole('listitem')
    .map((row) => row.textContent ?? '')
  expect(lines.map((line) => line.split('%')[0])).toEqual([
    'Bulldogleague30',
    'Stinger29',
    'Sheriff28',
    'Guardian27',
  ])
  expect(within(card('Force buy')).getAllByRole('listitem')[0].dataset.tip).toBe(
    'Bulldog\n30% (30/100 player rounds)\n20 points more than the league (10%, 100 player rounds)',
  )
})

it('leaves out a buy the team never made, and shows only the count of a small sample', () => {
  state.rows = [gun('ghost', 'pistol', 3, 5)]
  render(<GunBuys team="cloud9" />)
  expect(screen.queryByRole('heading', { name: 'Force buy' })).toBeNull()
  expect(card('Pistol rounds').textContent).toContain('3/5')
})
