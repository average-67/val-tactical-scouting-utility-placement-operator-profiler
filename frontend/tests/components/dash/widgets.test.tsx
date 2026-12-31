import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import type { OverviewOut } from '@/api/generated'
import { Rounds } from '@/components/dash/widgets'

const share = { count: 9, total: 18 }

type LinkProps = { to: string; search?: object; children?: ReactNode }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, search, children }: LinkProps) => (
    <a href={`${to} ${JSON.stringify(search)}`}>{children}</a>
  ),
}))
vi.mock('@/hooks/use-links', () => ({ useLinks: () => ({ gun: () => undefined }) }))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useOperator: () => ({ data: undefined }),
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

it('prints the league beside the full buys', () => {
  render(<Rounds o={o} team="c9" window="2025" />)
  const tile = screen.getByText('Full buys won').closest('dt')?.parentElement
  expect(tile?.textContent).toContain('56%')
})
