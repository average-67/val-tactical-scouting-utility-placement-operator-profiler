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
