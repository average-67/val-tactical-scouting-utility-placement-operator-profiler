import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Player } from '@/api/generated'
import { FaceRow } from '@/components/players/players-sections'

const player = (name: string, kills: number, fights: object | null) =>
  ({
    name,
    fights,
    agents: [],
    totals: { maps: 10, kills, deaths: 100, assists: 0, orbs: 0 },
  }) as unknown as Player

it('shows a player without round detail, with the K/D of every map', () => {
  const open = vi.fn()
  const players = [
    player('OXY', 110, { rounds: 20, kills: 9, deaths: 3 }),
    player('Jackk', 95, null),
  ]
  render(<FaceRow players={players} open="OXY" onOpen={open} />)
  expect(screen.getByText('K/D 1.10')).toBeTruthy()
  expect(screen.getByText('K/D 0.95')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /Jackk/ }))
  expect(open).toHaveBeenCalledWith('Jackk')
})
