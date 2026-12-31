import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import type { NextAgent } from '@/api/generated'
import { NextFive } from '@/components/players/next-five'

type LinkProps = { to: string; children: ReactNode }

vi.mock('@/hooks/address/use-place', () => ({ useCountry: () => undefined }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: LinkProps) => <a href={to}>{children}</a>,
}))
vi.mock('@/hooks/address/use-links', () => ({
  useLinks: () => ({ agent: () => ({ to: '/agent' }) }),
}))
vi.mock('@/hooks/data/use-accuracy', () => ({ useAccuracyRows: () => ({ row: () => undefined }) }))
vi.mock('@/api/generated', async (load) => ({
  ...(await load<object>()),
  useAccuracy: () => ({
    data: {
      status: 200,
      data: {
        agents_by_last: [
          {
            recent: true,
            won: false,
            first: { count: 8, total: 10 },
            two: { count: 9, total: 10 },
          },
          {
            recent: false,
            won: false,
            first: { count: 40, total: 100 },
            two: { count: 54, total: 100 },
          },
        ],
      },
    },
  }),
}))

const five: NextAgent[] = [
  { player: 'Ace', agent: 'jett', second: 'raze', before: { count: 1, total: 2 } },
]

it('names a second agent and its record only when the last time is old', () => {
  const at = (days: number, recent: boolean) => (
    <NextFive five={five} map="haven" last={{ days, won: false, recent }} />
  )
  const { rerender } = render(at(90, false))
  const sure = () => within(screen.getByLabelText('How sure'))
  expect(sure().getByText('(40/100 agents)')).toBeTruthy()
  expect(sure().getByText('(54/100 agents)')).toBeTruthy()
  expect(screen.getByText(/Raze/)).toBeTruthy()
  rerender(at(3, true))
  expect(sure().getByText('(8/10 agents)')).toBeTruthy()
  expect(sure().queryByText('(9/10 agents)')).toBeNull()
  expect(screen.queryByText(/Raze/)).toBeNull()
})
