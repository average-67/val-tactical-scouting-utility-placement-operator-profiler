import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Side } from '@/api/generated'
import { CompBlock } from '@/components/habits/comp-block'
import { SpikeBlock } from '@/components/habits/spike'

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
  useLinks: () => ({
    map: (map: string) => ({ to: `/maps/${map}` }),
    player: (name: string, map: string) => ({ to: `/players/${name}/${map}` }),
    agent: (name: string, map: string) => ({ to: `/agents/${name}/${map}` }),
  }),
}))
vi.mock('@/hooks/use-pick', () => ({ useChoice: () => ['attacker', () => {}] }))
vi.mock('@/hooks/use-accuracy', () => ({ useAccuracyRows: () => ({ row: () => undefined }) }))
vi.mock('@/components/map/heat-map', () => ({ HeatMap: () => null }))

const share = { count: 20, total: 40 }
const side = {
  side: Side.attacker,
  planted: share,
  won: share,
  league: share,
  league_won: share,
  sites: [{ site: 'A Site', planted: share, won: share, league: share, spots: [] }],
  times: [],
  planters: [{ player: 'neT', agent: 'jett', count: 5 }],
}
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useSpike: () => ({
    data: { status: 200, data: { maps: [{ map: 'lotus', sides: [side] }] } },
  }),
}))

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
)

afterEach(cleanup)

const hrefOf = (name: string | RegExp) => screen.getByRole('link', { name }).getAttribute('href')

describe('clicks on Habits', () => {
  it('opens a map from the plants graph and a planter on the chosen map', () => {
    render(<SpikeBlock team="a" />)
    expect(hrefOf(/Lotus/)).toBe('/maps/lotus')
    cleanup()
    render(<SpikeBlock team="a" map="lotus" />)
    expect(hrefOf('neT')).toBe('/players/neT/lotus')
  })

  it('opens an agent of the map from its picture', () => {
    render(<CompBlock agents={['jett']} rate={share} map="lotus" />)
    expect(hrefOf('Jett')).toBe('/agents/jett/lotus')
  })
})
