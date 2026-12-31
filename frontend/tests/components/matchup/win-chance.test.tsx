import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { AccuracyKind } from '@/api/generated'
import { WinChance } from '@/components/matchup/win-chance'

vi.mock('@/api/generated', async (real) => ({
  ...(await real<object>()),
  usePlayers: () => ({}),
}))
vi.mock('@tanstack/react-router', async (real) => ({
  ...(await real<object>()),
  Link: ({ children }: { children: string }) => <a>{children}</a>,
}))
vi.mock('@/hooks/data/use-teams', () => ({ useTeamList: () => ({ name: (s: string) => s }) }))
vi.mock('@/hooks/data/use-accuracy', () => ({ useAccuracyRows: () => ({ pending: true }) }))
vi.mock('@/components/shared/layout/names', () => ({
  TeamName: ({ slug }: { slug: string }) => slug,
}))

it('shows both records, and says so when there are too few maps for a chance', () => {
  const records = { a: { count: 12, total: 20 }, b: { count: 5, total: 20 } }
  const line = (kind: AccuracyKind) =>
    render(<WinChance w={{ chance: 60, kind, records }} team="a" opponent="b" />).container
      .textContent
  expect(line(AccuracyKind.win_estimate)).toContain('b won25%5/20 maps')
  expect(line(AccuracyKind.win_estimate_under_ready)).toContain('Not enough maps')
})

it('calls a gap under 15 points about the same', () => {
  const text = (won: number) =>
    render(
      <WinChance
        w={{
          chance: 50,
          kind: AccuracyKind.win_estimate,
          records: { a: { count: won, total: 100 }, b: { count: 40, total: 100 } },
        }}
        team="a"
        opponent="b"
      />,
    ).container.textContent
  expect(text(54)).toContain('Both win about as many of their maps.')
  expect(text(55)).toContain('a wins more of its maps.')
})
