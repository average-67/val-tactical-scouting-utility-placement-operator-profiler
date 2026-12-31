import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Habit } from '@/api/generated'
import { HabitBoard } from '@/components/habits/habit-board'
import type { MatchupHabit } from '@/components/matchup/matchup-data'
import { HabitsBlock } from '@/components/matchup/matchup-sections'

vi.mock('@/hooks/use-accuracy', () => ({ useAccuracyRows: () => ({ habitRow: () => undefined }) }))

afterEach(cleanup)

const share = { count: 20, total: 40 }
const habit = (key: string) => ({ key, rate: share, league: share }) as Habit
const KEYS = ['pistol', 'pace', 'spacing', 'trade', 'post_plant']
const LOOKS = [
  ['orange', 'stall'],
  ['green', 'recon'],
  ['cyan', 'wall'],
  ['pink', 'ultimate'],
  ['orange', 'stall'],
]
const looks = () =>
  screen
    .getAllByRole('listitem')
    .map((row) => [
      row.querySelector<HTMLElement>('[data-tone]')?.dataset.tone,
      row.querySelector('.bar-fill')?.className.match(/--kind-(\w+)/)?.[1],
    ])

it('gives a row one colour, for its icon and for its bar', () => {
  render(
    <HabitBoard
      rows={KEYS.map(habit)}
      extra={[{ label: 'Half time', help: '', share, unit: 'maps', tone: 'gold' }]}
    />,
  )
  expect(looks()).toEqual([...LOOKS, ['gold', 'flash']])
})

it('keeps the colour of a habit on Head to head', () => {
  const habits = KEYS.map((key) => ({ key, team: share, opponent: share }) as MatchupHabit)
  render(<HabitsBlock habits={habits} them="A" us="B" />)
  expect(looks()).toEqual(LOOKS)
})
