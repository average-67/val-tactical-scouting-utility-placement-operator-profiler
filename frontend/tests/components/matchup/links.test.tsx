import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MatchupOut } from '@/api/generated'
import { DuelsBlock } from '@/components/matchup/duels'
import { SideBySide } from '@/components/matchup/side-by-side'
import { Holders } from '@/components/matchup/holders'
import { MapsFavourBlock } from '@/components/matchup/matchup-sections'
import { Meetings } from '@/components/matchup/meetings'
import { mapPairs } from '@/components/matchup/matchup-data'
import { MapsBlock } from '@/components/start/maps-block'

type LinkProps = { to: string; children: ReactNode; 'aria-label'?: string }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, 'aria-label': label }: LinkProps) => (
    <a href={to} aria-label={label}>
      {children}
    </a>
  ),
}))
vi.mock('@/hooks/use-lineup', async () => (await import('../lineup-mock')).everyone)
vi.mock('@/hooks/use-links', () => ({
  useLinks: (of = 'a') => ({
    map: (map: string) => ({ to: `/maps/${map}` }),
    team: (slug: string) => ({ to: `/teams/${slug}` }),
    player: (name: string) => ({ to: `/${of}/players/${name}` }),
    ability: (ability: string, map: string) => ({ to: `/${of}/utility/${map}/${ability}` }),
  }),
}))
vi.mock('@/hooks/use-teams', () => ({
  useTeamList: () => ({ name: (slug: string) => slug.toUpperCase(), options: [] }),
  useTeamOption: (slug: string) => ({ slug }),
}))
vi.mock('@/components/teams/team-badge', () => ({ TeamBadge: () => null }))
vi.mock('@/components/shared/player-flag', () => ({ PlayerFlag: () => null }))
vi.mock('@/components/map/map-view', () => ({ MapView: () => null }))
vi.mock('@/hooks/use-pick', () => ({
  useChoice: () => ['all', () => {}],
  usePick: () => ({ pick: undefined, setPick: () => {} }),
  usePickMap: () => () => {},
}))
vi.mock('@/hooks/use-media', () => ({ useMedia: () => false }))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  usePlayers: () => ({ data: undefined }),
  useSpots: () => ({ data: undefined, isPending: false }),
  useHistory: () => ({
    data: {
      status: 200,
      data: {
        matches: [{ games: [{ duels: [{ player: 'neT', against: 'trent', ...tallies }] }] }],
      },
    },
  }),
}))
vi.mock('@/components/shared/use-top', () => ({
  useTop: (_: string, rows: unknown[]) => ({ rows }),
}))

const { tallies } = vi.hoisted(() => ({
  tallies: {
    kills: 3,
    deaths: 2,
    first_kills: 1,
    first_deaths: 0,
    trade_kills: 0,
    trade_deaths: 0,
    damage: 300,
    damage_taken: 200,
    operator_kills: 0,
    operator_deaths: 0,
  },
}))

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
)

afterEach(cleanup)

const share = { count: 8, total: 20 }
const hrefOf = (name: string | RegExp) =>
  screen.getAllByRole('link', { name })[0].getAttribute('href')
const record = { map: 'lotus', maps: share, rounds: share }
const side = (main_holder: string) => ({
  operator: { main_holder, hold: share },
  maps: [record],
})
const matchup = { team: side('neT'), opponent: side('trent') } as unknown as MatchupOut

describe('clicks on head to head and Start', () => {
  it('opens a map from its row', () => {
    render(<MapsBlock maps={[record] as never} />)
    expect(hrefOf('Lotus')).toBe('/maps/lotus')
    cleanup()
    render(
      <MapsFavourBlock
        team="a"
        opponent="b"
        them="A"
        us="B"
        m={matchup}
        pairs={mapPairs(matchup)}
      />,
    )
    expect(hrefOf('Lotus')).toBe('/maps/lotus')
  })

  it('opens each Operator holder with their own team', () => {
    render(<Holders m={matchup} teams={['a', 'b']} />)
    expect(hrefOf('neT')).toBe('/a/players/neT')
    expect(hrefOf('trent')).toBe('/b/players/trent')
    expect(hrefOf('B')).toBe('/teams/b')
  })

  it('opens an ability of the team that casts it, on that map', () => {
    const counter = {
      spot_cell: 1,
      ability: 'trapwire',
      map: 'lotus',
      hit: share,
      clear_with: [{ ability: 'recon-bolt', count: share }],
    }
    render(<Meetings team="a" opponent="b" map="lotus" hits={[counter] as never} />)
    expect(hrefOf(/Trapwire at/)).toBe('/a/utility/lotus/trapwire')
    expect(hrefOf(/Recon bolt/i)).toBe('/b/utility/lotus/recon-bolt')
  })

  it('opens each duel player and team with their own team', () => {
    render(<DuelsBlock team="a" opponent="b" />)
    expect(hrefOf('neT')).toBe('/a/players/neT')
    expect(hrefOf('trent')).toBe('/b/players/trent')
    expect(hrefOf('A, a')).toBe('/teams/a')
  })

  it('opens a team from its name over its map', () => {
    render(<SideBySide team="a" opponent="b" map="lotus" names={['A', 'B']} />)
    expect(hrefOf('B')).toBe('/teams/b')
  })
})
