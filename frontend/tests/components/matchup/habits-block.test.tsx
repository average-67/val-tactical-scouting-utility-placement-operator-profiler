import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { HabitKey } from '@/api/generated'
import type { MatchupHabit } from '@/components/matchup/matchup-data'
import { HabitsBlock } from '@/components/matchup/matchup-sections'
import { habitName } from '@/lib/stats/habits'

const NONE = { count: 0, total: 0 }
const habit = (key: HabitKey, count: number) =>
  ({
    key,
    team: count ? { count, total: 40 } : NONE,
    opponent: NONE,
  }) as MatchupHabit

it('leaves out a habit without rounds, and the whole card when none is left', () => {
  const { container, rerender } = render(
    <HabitsBlock habits={[habit('pistol', 0), habit('comp', 0)]} them="Cloud9" us="NRG" />,
  )
  expect(container.innerHTML).toBe('')
  rerender(<HabitsBlock habits={[habit('pistol', 10), habit('comp', 0)]} them="Cloud9" us="NRG" />)
  expect(screen.getByRole('heading', { name: /Habits/ })).toBeTruthy()
  expect(screen.getByText('25%')).toBeTruthy()
  expect(screen.getByText(habitName({ key: 'pistol' } as MatchupHabit))).toBeTruthy()
  expect(screen.queryByText(habitName({ key: 'comp' } as MatchupHabit))).toBeNull()
})
