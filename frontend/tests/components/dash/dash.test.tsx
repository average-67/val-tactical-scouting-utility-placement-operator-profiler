import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { HistorySeries } from '@/api/generated'

vi.mock('@/hooks/use-teams', () => ({
  useTeamList: () => ({ name: (slug: string) => `Team ${slug}`, options: [] }),
}))
vi.mock('@/components/teams/team-badge', () => ({ TeamBadge: () => null }))

import { Form } from '@/components/dash/form'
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

it('shows the last ten series, the newest on the right, and opens one', () => {
  const open = vi.fn()
  render(<Form matches={matches} onOpen={open} />)
  const squares = screen.getAllByRole('button')
  expect(squares).toHaveLength(10)
  expect(squares.at(-1)?.getAttribute('aria-label')).toBe('Team 0, lost 1:2')
  expect(screen.queryByText('6/10')).not.toBeNull()
  fireEvent.click(squares.at(-1)!)
  expect(open).toHaveBeenCalledWith('s0')
})

it('turns to older matches and back', () => {
  render(<LastMatches matches={matches} onOpen={vi.fn()} />)
  expect(turn('Newer matches').disabled).toBe(true)
  expect(screen.queryByText('Team 9')).toBeNull()
  fireEvent.click(turn('Older matches'))
  expect(screen.queryByText('Team 9')).not.toBeNull()
  expect(turn('Older matches').disabled).toBe(true)
})
