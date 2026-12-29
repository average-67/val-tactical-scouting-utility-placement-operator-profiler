import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Player } from '@/api/generated'
import { BigRoundsBlock } from '@/components/players/big-rounds'
import { AgentsTable, HabitsTable } from '@/components/players/player-tables'
import { MapAgentsBlock, ScoreboardBlock } from '@/components/players/players-fights'
import { TradeGridBlock } from '@/components/players/trade-grid'
import type { Fought } from '@/components/players/fights-data'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children?: ReactNode }) => <a href={to}>{children}</a>,
}))
vi.mock('@/hooks/use-lineup', async () => (await import('../lineup-mock')).everyone)
vi.mock('@/hooks/use-links', () => ({
  useLinks: () =>
    new Proxy(
      {},
      {
        get:
          (_, kind: string) =>
          (...at: string[]) => ({ to: [kind, ...at].join('/') }),
      },
    ),
}))
vi.mock('@/components/shared/player-flag', () => ({ PlayerFlag: () => null }))
vi.mock('@/hooks/use-media', () => ({ useMedia: () => false }))

afterEach(cleanup)

const share = { count: 9, total: 18 }
const fights = {
  kills: 10,
  deaths: 8,
  assists: 3,
  damage: 2000,
  rounds: 18,
  kast: share,
  head: share,
  first_kills: share,
  first_deaths: share,
  clutches: share,
}
const player = (name: string, mate: string) =>
  ({
    name,
    agents: [{ agent: 'jett', games: share, won: share, fights }],
    fights,
    maps: [{ map: 'lotus', agent: 'jett', agent_maps: 2, won: share, fights, site: null }],
    trades: [{ teammate: mate, traded: share }],
    big_rounds: null,
    lurks: null,
    sides: [],
    rounds: 18,
  }) as unknown as Fought
const players = [player('OXY', 'v1c'), player('v1c', 'OXY')]

const hrefs = (name: string) =>
  screen.getAllByRole('link', { name }).map((a) => a.getAttribute('href'))

it('opens a player from the stats, the maps and the trades', () => {
  render(<ScoreboardBlock players={players} />)
  expect(hrefs('OXY')).toEqual(['player/OXY/'])
  cleanup()
  render(<MapAgentsBlock players={players} />)
  expect(hrefs('v1c')).toEqual(['player/v1c/'])
  expect(hrefs('Lotus')).toEqual(['map/lotus'])
  cleanup()
  render(<TradeGridBlock players={players} roster={players} />)
  expect(hrefs('OXY')).toEqual(['player/OXY', 'player/OXY'])
})

it('opens a player from the key rounds', () => {
  const big = { rounds: 18, multikills: [9, 0, 0, 0], clutches: [], plants: share, defuses: share }
  render(<BigRoundsBlock players={[{ ...players[0], big_rounds: big } as unknown as Player]} />)
  expect(hrefs('OXY')).toEqual(['player/OXY/'])
})

it('opens an agent and a map from the card of a player', () => {
  render(<AgentsTable agents={players[0].agents} map="bind" />)
  expect(hrefs('Jett')).toEqual(['agent/jett/bind'])
  const two = ['lotus', 'bind'].map((map) => ({ map, won: share, fights }))
  render(<HabitsTable p={{ ...players[0], maps: two } as unknown as Fought} oneMap={false} />)
  expect(screen.getAllByRole('link', { name: /Lotus|Bind/ })).toHaveLength(2)
})
