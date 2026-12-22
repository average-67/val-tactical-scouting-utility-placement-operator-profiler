import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import type { HistoryRound } from '@/api/generated'
import { RoundStrip } from '@/components/history/round-strip'

const round = (number: number, winner: 'team' | 'opponent', turning = false): HistoryRound => ({
  number,
  winner,
  turning,
  chance_before: number === 2 ? null : 31.4,
  winner_chance_before: turning ? 22.3 : null,
})

afterEach(cleanup)

it('marks every round and names the turning ones with their chance', () => {
  render(
    <RoundStrip
      team="Cloud9"
      rounds={[round(1, 'team'), round(2, 'opponent'), round(3, 'team', true)]}
    />,
  )
  expect(screen.getAllByRole('listitem')).toHaveLength(3)
  expect(screen.getByText(/Round 2: lost, no chance known/)).toBeTruthy()
  expect(screen.getByText(/Ringed: the round .*\(round 3, winner 22% chance before\)/)).toBeTruthy()
})

it('gives a turning round the team lost the chance of its winner, and counts the rounds', () => {
  const lost = { ...round(1, 'opponent', true), chance_before: 80 }
  render(<RoundStrip team="Cloud9" rounds={[lost, round(3, 'team', true)]} />)
  expect(
    screen.getByText(/Ringed: the 2 rounds .*\(round 1, winner 22% .*; round 3, winner 22% /),
  ).toBeTruthy()
})

it('shows a round summary with the running score when a cell is clicked', () => {
  render(<RoundStrip team="Cloud9" rounds={[round(1, 'team'), round(2, 'opponent')]} />)
  fireEvent.click(screen.getAllByRole('button')[1])
  expect(screen.getByRole('status').textContent).toMatch(/Round 2: lost by Cloud9, score 1:1/)
})
