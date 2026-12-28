import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { StatTile } from '@/components/shared/plots'

vi.mock('@tanstack/react-router', () => ({ Link: 'a' }))

const show = (count: number, total: number, league?: number) =>
  render(
    <ul>
      <StatTile label="First tower" share={{ count, total }} league={league} unit="games" />
    </ul>,
  ).container

it('shows the share with its count, and how far it is from the league', () => {
  const tile = show(12, 20, 45)
  expect(tile.textContent).toContain('60%')
  expect(screen.getByText('12/20')).toBeTruthy()
  expect(tile.textContent).toContain('▲ 15 pts vs league 45%')
})

it('keeps the count and drops the percentage when there are too few', () => {
  const tile = show(2, 5, 45)
  expect(tile.textContent).toContain('2/5')
  expect(tile.textContent).not.toContain('%')
})
