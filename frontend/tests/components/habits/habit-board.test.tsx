import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Habit } from '@/api/generated'
import { HabitBoard } from '@/components/habits/habit-board'

vi.mock('@/hooks/use-accuracy', () => ({ useAccuracyRows: () => ({ habitRow: () => undefined }) }))

const share = { count: 20, total: 40 }
const habit = (key: string) => ({ key, rate: share, league: share }) as Habit

it('gives a row one colour, for its icon and for its bar', () => {
  render(
    <HabitBoard
      rows={['pistol', 'pace', 'spacing', 'trade', 'post_plant'].map(habit)}
      extra={[{ label: 'Half time', help: '', share, unit: 'maps', tone: 'gold' }]}
    />,
  )
  const looks = screen
    .getAllByRole('listitem')
    .map((row) => [
      row.querySelector<HTMLElement>('[data-tone]')?.dataset.tone,
      row.querySelector('.bar-fill')?.className.match(/--kind-(\w+)/)?.[1],
    ])
  expect(looks).toEqual([
    ['orange', 'stall'],
    ['green', 'recon'],
    ['cyan', 'wall'],
    ['pink', 'ultimate'],
    ['orange', 'stall'],
    ['gold', 'flash'],
  ])
})
