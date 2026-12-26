import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { AccuracyKind } from '@/api/generated'
import { WinChance } from '@/components/matchup/win-chance'

vi.mock('@/hooks/use-teams', () => ({ useTeamList: () => ({ name: (s: string) => s }) }))
vi.mock('@/hooks/use-accuracy', () => ({ useAccuracyRows: () => ({ pending: true }) }))

it('says the win chance counts all games, whatever the window of the page', () => {
  const records = { a: { count: 12, total: 20 }, b: { count: 5, total: 20 } }
  const line = (kind: AccuracyKind) =>
    render(<WinChance w={{ chance: 60, kind, records }} team="a" opponent="b" />).container
      .textContent
  expect(line(AccuracyKind.win_estimate)).toContain('b won 5 of 20 maps (25%), over all games.')
  expect(line(AccuracyKind.win_estimate_under_ready)).toContain('over all games.')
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
  expect(text(54)).toContain('a and b win about as many of their maps.')
  expect(text(55)).toContain('a wins more of its maps.')
})
