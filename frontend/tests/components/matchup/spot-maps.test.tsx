import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ query: {} as object }))

vi.mock('@/api/generated', async (real) => ({
  ...(await real<object>()),
  useMatchup: () => state.query,
  useSpots: () => state.query,
}))
vi.mock('@/components/shared/layout/names', () => ({
  TeamName: ({ slug }: { slug: string }) => slug,
}))

import { Side } from '@/api/generated'
import { DifferenceMap } from '@/components/matchup/difference-map'
import { SideBySide } from '@/components/matchup/side-by-side'

afterEach(cleanup)

const pair = { team: 'a', opponent: 'b', map: 'bind', names: ['A', 'B'] as [string, string] }
const both = () =>
  render(
    <>
      <DifferenceMap side={Side.attacker} {...pair} />
      <SideBySide {...pair} />
    </>,
  ).container

it('claims nothing about spots while the answers load', () => {
  state.query = { isPending: true }
  expect(both().textContent).not.toContain('No ')
  expect(screen.getAllByRole('status')).toHaveLength(3)
})

it('says a failed request failed, not that there are no spots', () => {
  for (const data of [undefined, { status: 500, data: {} }]) {
    state.query = { isPending: false, data }
    const text = both().textContent
    expect(text).not.toContain('No ')
    expect(screen.getAllByText('Could not load this. Try again.')).toHaveLength(3)
    cleanup()
  }
})

it('says there is no shared spot only on an answer', () => {
  state.query = { isPending: false, data: { status: 200, data: { difference: [], spots: [] } } }
  render(<DifferenceMap side={Side.attacker} {...pair} />)
  expect(screen.getByText('No spot where both teams cast on this map and side.')).toBeTruthy()
})
