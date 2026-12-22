import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MapCards } from '@/components/map/map-cards'

const played = new Map([
  ['lotus', 4],
  ['haven', 2],
])
const chosen = () =>
  screen.getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'true')

it('tells a screen reader which map is chosen', () => {
  const props = { maps: ['lotus', 'haven'], played, all: 6, onPick: vi.fn() }
  const { rerender } = render(<MapCards {...props} selected="haven" />)
  expect(chosen().map((b) => b.textContent)).toEqual([expect.stringContaining('Haven')])
  rerender(<MapCards {...props} />)
  expect(chosen().map((b) => b.textContent)).toEqual([expect.stringContaining('All maps')])
})
