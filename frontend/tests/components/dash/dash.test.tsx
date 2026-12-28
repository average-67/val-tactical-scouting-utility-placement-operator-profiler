import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { HistorySeries } from '@/api/generated'

vi.mock('@/hooks/use-teams', () => ({
  useTeamList: () => ({ name: (slug: string) => `Team ${slug}`, options: [] }),
}))
vi.mock('@/components/teams/team-badge', () => ({ TeamBadge: () => null }))

import { LastMatches } from '@/components/dash/last-matches'

const turn = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })

// newest first, every third one lost
const matches = Array.from({ length: 12 }, (_, i) => ({
  key: `s${i}`,
  opponent: `${i}`,
  date: '2026-10-01',
  event: 'Cup',
  won: i % 3 !== 0,
  score: { count: i % 3 ? 2 : 1, total: 3 },
})) as HistorySeries[]

it('counts the latest ten and opens the one you pick', () => {
  const open = vi.fn()
  render(<LastMatches mark="crosshair" matches={matches} onOpen={open} />)
  expect(screen.queryByText('6/10')).not.toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /Team 0/ }))
  expect(open).toHaveBeenCalledWith('s0')
})

it('turns to older matches and back', () => {
  render(<LastMatches mark="crosshair" matches={matches} onOpen={vi.fn()} />)
  expect(turn('Newer matches').disabled).toBe(true)
  expect(screen.queryByText('Team 5')).toBeNull()
  fireEvent.click(turn('Older matches'))
  expect(screen.queryByText('Team 5')).not.toBeNull()
  fireEvent.click(turn('Older matches'))
  expect(turn('Older matches').disabled).toBe(true)
})
