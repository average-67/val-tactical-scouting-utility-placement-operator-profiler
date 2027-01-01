import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { AfterRows } from '@/components/veto/veto-visual'

type LinkProps = { to: string; children: ReactNode }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: LinkProps) => <a href={to}>{children}</a>,
}))
vi.mock('@/hooks/address/use-links', () => ({
  useLinks: () => ({ map: (map: string) => ({ to: `/maps/${map}` }) }),
}))

describe('veto visuals', () => {
  it('after rows print x of n series, and each map opens its own page', () => {
    render(<AfterRows rows={[{ gone: 'ascent', then: 'lotus', rate: { count: 4, total: 10 } }]} />)
    expect(screen.getByText(/4\/10 series/)).toBeTruthy()
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/maps/ascent',
      '/maps/lotus',
    ])
  })
})
