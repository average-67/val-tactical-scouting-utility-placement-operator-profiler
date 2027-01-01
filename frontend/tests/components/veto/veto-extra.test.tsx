import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { AccuracyKind } from '@/api/generated'
import { OpponentBansBlock, banFlags } from '@/components/veto/veto-extra'

type LinkProps = { to: string; children: ReactNode }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: LinkProps) => <a href={to}>{children}</a>,
}))
vi.mock('@/hooks/address/use-links', () => ({
  useLinks: () => ({ map: (map: string) => ({ to: `/maps/${map}` }) }),
}))
vi.mock('@/hooks/data/use-accuracy', () => ({ useAccuracyRows: () => ({ row: () => undefined }) }))

describe('veto extra blocks', () => {
  it('keeps only the opponent-ban flags, prints x of n series and opens the map', () => {
    const f = (kind: AccuracyKind, subject: string) => ({
      kind,
      subject,
      side: null,
      count: 2,
      total: 13,
      league: { count: 21, total: 130 },
      value: null,
      league_value: null,
    })
    const flags = [
      f(AccuracyKind.operator_agent, 'jett'),
      f(AccuracyKind.protect_most_played, 'lotus'),
    ]
    expect(banFlags(flags)).toHaveLength(1)
    render(<OpponentBansBlock flags={flags} />)
    expect(screen.getByText(/2\/13/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Lotus' }).getAttribute('href')).toBe('/maps/lotus')
  })
})
