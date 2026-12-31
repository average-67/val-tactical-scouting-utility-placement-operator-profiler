import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ navigate: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => state.navigate }))
vi.mock('@/api/generated', async (real) => ({
  ...(await real<object>()),
  useFilterValues: () => ({
    data: {
      status: 200,
      data: {
        maps: [
          { value: 'bind', games: 4 },
          { value: 'lotus', games: 9 },
        ],
        opponents: [{ value: 'sentinels', by_map: [{ value: 'bind', games: 1 }] }],
      },
    },
  }),
}))

import { MapChoice } from '@/components/filters/map-choice'

afterEach(cleanup)

it('offers the maps they play most first and keeps the other filters', () => {
  render(<MapChoice team="a" title="Fights by map" />)
  const maps = within(screen.getByRole('list')).getAllByRole('button')
  expect(maps.map((b) => b.textContent)).toEqual(['Lotus9 maps', 'Bind4 maps'])
  fireEvent.click(maps[0])
  const { search } = state.navigate.mock.calls[0][0]
  expect(search({ side: 'attack' })).toEqual({ side: 'attack', map: 'lotus' })
})

it('offers only the maps played against the chosen opponent', () => {
  const { rerender } = render(<MapChoice team="a" against="sentinels" title="Fights by map" />)
  const maps = within(screen.getByRole('list')).getAllByRole('button')
  expect(maps.map((b) => b.textContent)).toEqual(['Bind1 map'])
  rerender(<MapChoice team="a" against="nobody" title="Fights by map" />)
  expect(screen.queryByRole('list')).toBeNull()
})
