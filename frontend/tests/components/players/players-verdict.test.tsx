import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { Fought } from '@/components/players/fights-data'
import { PlayersVerdict } from '@/components/players/players-sections'

const player = (name: string, maps: number, kills: number, played = maps) =>
  ({
    name,
    played: { count: played, total: 20 },
    maps: [{ won: { count: 0, total: maps } }],
    fights: { kills, deaths: 10, rounds: 100, first_kills: { count: kills, total: 100 } },
  }) as unknown as Fought

const text = (players: Fought[]) =>
  render(<PlayersVerdict players={players} />).container.textContent

it('does not name a player with under 8 maps as leading the team', () => {
  expect(text([player('sub', 2, 40), player('main', 20, 15)])).toContain(
    'main opens the rounds and leads the team.',
  )
  expect(text([player('sub', 2, 40)])).toContain('No player has 8 maps or more here')
})

it('divides kills by the maps they were counted on, not by every map played', () => {
  expect(text([player('main', 10, 150, 20)])).toContain('15.0 kills and 1.0 deaths a map (10 maps)')
})
