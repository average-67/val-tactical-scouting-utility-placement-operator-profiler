import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { HistoryRound } from '@/api/generated'

vi.mock('@/hooks/data/use-teams', () => ({
  useTeamList: () => ({ name: (s: string) => s.toUpperCase(), options: [] }),
  useTeamOption: () => ({}),
}))
vi.mock('@/components/teams/team-badge', () => ({ TeamBadge: () => null }))
vi.mock('@/hooks/address/use-links', () => ({ useLinks: () => ({ team: () => undefined }) }))
const url = vi.hoisted(() => ({ round: undefined as string | undefined }))
vi.mock('@/hooks/address/use-pick', () => ({
  usePick: (key: string) => {
    const [pick, setPick] = useState(url.round)
    expect(key).toBe('round')
    return { pick, toggle: (v: string) => setPick(pick === v ? undefined : v) }
  },
}))

import { RoundStrip } from '@/components/match/round-strip'

const round = (number: number, rest: Partial<HistoryRound> = {}): HistoryRound => ({
  number,
  winner: 'team',
  side: number > 12 ? 'defender' : 'attacker',
  ended: 'elimination',
  turning: false,
  chance_before: null,
  winner_chance_before: null,
  ...rest,
})
const upTo = (n: number, rest?: Partial<HistoryRound>) =>
  Array.from({ length: n }, (_, i) => round(i + 1, rest))

const show = (rounds: HistoryRound[]) =>
  render(<RoundStrip rounds={rounds} team="c9" opponent="nrg" />)
const headings = () => screen.getAllByRole('heading').map((h) => h.textContent)

afterEach(cleanup)

it('splits a map into halves by side, with the score of each, and overtime', () => {
  show([
    ...upTo(12),
    ...Array.from({ length: 12 }, (_, i) => round(i + 13, { winner: 'opponent' })),
    round(25),
    round(26, { side: 'attacker' }),
  ])
  expect(headings()).toEqual(['Attack12:0', 'Defence0:12', 'Overtime2:0'])
  expect(screen.getAllByRole('button')).toHaveLength(26)
})

it('names the halves when the data has no sides', () => {
  show(upTo(13, { side: null, ended: null }))
  expect(headings()).toEqual(['First half12:0', 'Second half1:0'])
  expect(screen.queryAllByRole('listitem', { name: '' })).toHaveLength(13)
})

it('tells how a round went and the score after it when it is pressed', () => {
  show([round(1, { chance_before: 64.2 }), round(2, { winner: 'opponent', ended: 'defuse' })])
  fireEvent.click(screen.getByRole('button', { name: /^Round 2/ }))
  expect(screen.getByRole('status').textContent).toBe(
    'Round 2: C9 lost on attack. Spike defused. Score after it: 1:1.',
  )
  fireEvent.click(screen.getByRole('button', { name: /^Round 1/ }))
  expect(screen.getByRole('status').textContent).toBe(
    'Round 1: C9 won on attack. Elimination. Score after it: 1:0. Chance for C9 before it: 64%.',
  )
  fireEvent.click(screen.getByRole('button', { name: /^Round 1/ }))
  expect(screen.queryByRole('status')).toBeNull()
})

it('says when the map did not have the round of the address', () => {
  url.round = '99'
  show([round(1)])
  url.round = undefined
  expect(screen.getByText('Round 99 is not in the data for this map.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /^Round 1/ }))
  expect(screen.queryByText(/is not in the data/)).toBeNull()
})

it('gives a turning round the chance of its winner', () => {
  const turning = { turning: true, winner_chance_before: 22.3 }
  show([
    round(1, { ...turning, chance_before: 22.3 }),
    round(2, { ...turning, winner: 'opponent', chance_before: 80 }),
    round(3, { chance_before: 80 }),
  ])
  expect(
    screen.getByRole('button', { name: /^Round 1, Chance for C9 before it, 22%,/ }),
  ).toBeTruthy()
  expect(
    screen.getByRole('button', {
      name: /^Round 2, Chance for C9 before it, 80%,.* Chance for NRG before it: 22%/,
    }),
  ).toBeTruthy()
  expect(screen.getByText('Least expected wins')).toBeTruthy()
  expect(screen.getAllByRole('button', { name: /One of the least expected wins$/ })).toHaveLength(2)
})

it('explains only the marks that are on this map', () => {
  show([round(1), round(2, { ended: 'time' })])
  const legend = screen.getAllByRole('list')[0]
  expect(
    within(legend)
      .getAllByRole('listitem')
      .map((x) => x.textContent),
  ).toEqual(['Elimination', 'Time ran out'])
})

it('draws nothing without rounds', () => {
  expect(show([]).container.innerHTML).toBe('')
})

it('says what both teams bought and shows more about the pressed round', () => {
  const bought = (loadout: number | null) => ({ kind: 'full' as const, loadout, guns: ['vandal'] })
  render(
    <RoundStrip
      rounds={upTo(2)}
      buys={[{ number: 1, team: bought(24500), opponent: bought(null) }]}
      team="c9"
      opponent="nrg"
    >
      {(n) => <p>more about {n}</p>}
    </RoundStrip>,
  )
  const [first] = screen.getAllByRole('button')
  expect(first.getAttribute('aria-label')).toContain('C9 bought: 24,500 credits, Full buy')
  expect(first.getAttribute('aria-label')).not.toContain('NRG bought')
  expect(screen.getByText('more about 1')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /^Round 2/ }))
  expect(screen.getByText('more about 2')).toBeTruthy()
})
