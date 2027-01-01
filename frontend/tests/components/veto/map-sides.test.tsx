import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { MapSidesBlock } from '@/components/veto/map-sides'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}))
vi.mock('@/hooks/address/use-links', () => ({
  useLinks: () => ({ map: (map: string) => ({ to: `/maps/${map}` }) }),
}))

it('keeps the side they choose apart from the side they are given', () => {
  render(
    <MapSidesBlock
      sides={[
        { map: 'haven', chosen: { count: 2, total: 9 }, given: { count: 4, total: 10 } },
        { map: 'lotus', chosen: { count: 6, total: 8 }, given: { count: 0, total: 0 } },
      ]}
    />,
  )
  const group = (title: string) => within(screen.getByText(title).closest('section')!)
  expect(group('They choose attack on your pick').getAllByRole('link')).toHaveLength(2)
  const given = group('They get attack on their own pick')
  expect(given.getAllByRole('link')).toHaveLength(1)
  expect(given.getByText(/4\/10/)).toBeTruthy()
})
