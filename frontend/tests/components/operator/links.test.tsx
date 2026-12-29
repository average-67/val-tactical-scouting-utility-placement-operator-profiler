import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { Side, type OperatorOut, Weapon } from '@/api/generated'
import { GunCard } from '@/components/operator/gun-card'
import { HolderChain } from '@/components/operator/operator-visuals'
import { HolderBlock } from '@/components/operator/operator-sections'
import { GunBoard } from '@/components/operator/gun-board'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children?: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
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
vi.mock('@/hooks/use-accuracy', () => ({ useAccuracyRows: () => ({ row: () => undefined }) }))
vi.mock('@/hooks/use-pick', () => ({
  usePick: () => ({ pick: undefined }),
  useChoice: (_: string, __: unknown, usual: string) => [usual, () => {}],
}))
vi.mock('@/components/map/use-side-search', () => ({ useSideSearch: () => () => {} }))
vi.mock('@/components/shared/player-flag', () => ({ PlayerFlag: () => null }))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  usePlayers: () => ({ data: { status: 200, data: { players: [], gun_wins: [gunWin()] } } }),
}))

const share = { count: 9, total: 18 }

function gunWin() {
  return {
    weapon: 'vandal',
    buy: 'full',
    held: share,
    won: share,
    league_held: share,
    league_won: share,
  }
}

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

afterEach(cleanup)

const href = (name: string | RegExp) => screen.getByRole('link', { name }).getAttribute('href')

it('opens a gun from its card, on the map of the page', () => {
  render(<GunBoard team="c9" map="lotus" />)
  expect(href('Vandal')).toBe('gun/vandal/lotus')
})

it('opens the holder and the agent from the block of holders', () => {
  const o = {
    by_player: [{ player: 'OXY', held: share, won_with: share, opening_duels: share }],
    by_agent: [{ agent: 'jett', held: share }],
    by_buy: {},
    by_map: [],
    won_with: share,
    won_without: share,
    opening_duels: share,
    hold: { attacker: share, defender: share },
    league_hold: { attacker: share, defender: share },
  } as unknown as OperatorOut
  render(
    <HolderBlock o={o} gun="Operator" weapon={Weapon.operator} side={Side.attacker} map="bind" />,
  )
  expect(href('OXY')).toBe('player/OXY/bind')
  expect(href('Jett')).toBe('agent/jett/bind')
})

it('opens the most killing player and an agent of the holder order', () => {
  render(<GunCard gun="vandal" ranges={[]} by={{ player: 'OXY', agent: 'jett' }} map="bind" />)
  expect(href('OXY')).toBe('player/OXY/bind')
  render(<HolderChain agents={['neon']} map="bind" />)
  expect(href('Neon')).toBe('agent/neon/bind')
})
