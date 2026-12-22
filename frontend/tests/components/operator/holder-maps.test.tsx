import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { OperatorOut } from '@/api/generated'

const extra = vi.hoisted(() => vi.fn())
vi.mock('@/components/shared/history-popover', () => ({
  HistoryPopover: (p: { extra: unknown }) => {
    extra(p.extra)
    return null
  },
}))
vi.mock('@/hooks/use-accuracy', () => ({ useAccuracyRows: () => ({ row: () => undefined }) }))
vi.mock('@/components/map/use-side-search', () => ({ useSideSearch: () => vi.fn() }))
vi.mock('@/hooks/use-pick', () => ({ usePick: () => ({}), usePickMap: () => vi.fn() }))
vi.mock('@/hooks/use-top', () => ({ useTop: () => 0 }))
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn(), Link: () => null }))
vi.mock('@/hooks/use-teams', () => ({
  useRouteTeam: () => 'alpha',
  usePageSearch: () => ({}),
}))

import { AgentSelectBlock } from '@/components/operator/operator-extras'
import { HolderBlock } from '@/components/operator/operator-sections'

afterEach(() => {
  cleanup()
  extra.mockClear()
})

const share = { count: 3, total: 9 }
const sides = { attacker: share, defender: share }
const o = {
  last_holder: [{ agent: 'jett', player: 'Ace', maps: share, last_map_holder: true }],
  by_agent: [{ agent: 'jett', held: share }],
  hold: sides,
  league_hold: sides,
  by_map: [],
  by_buy: {},
  won_with: share,
  won_without: share,
  opening_duels: share,
  league_won_with: share,
  league_won_without: share,
  league_opening_duels: share,
} as unknown as OperatorOut

it('opens the maps where the agent held the weapon of the page', () => {
  render(<AgentSelectBlock o={o} gun="Odin" weapon="odin" />)
  expect(extra).toHaveBeenCalledWith({ agent: 'jett', how: 'held', weapon: 'odin' })
})

it('counts the maps for the agent, not for the player who had it last', () => {
  const { container } = render(<AgentSelectBlock o={o} gun="Odin" weapon="odin" />)
  const line = container.querySelector('ul.space-y-1 li')?.textContent
  expect(line).toContain('Ace had it last. Jett held it in')
  expect(line).toContain('their latest map with the Odin too')
})

it('opens the maps the team played on an agent, never the opponent', () => {
  render(<HolderBlock o={o} gun="Odin" weapon="odin" />)
  expect(extra).toHaveBeenCalledWith({ agent: 'jett', how: 'played' })
})
