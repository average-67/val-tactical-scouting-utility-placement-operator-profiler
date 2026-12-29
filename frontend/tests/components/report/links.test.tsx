import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { SheetMap } from '@/api/generated'
import { tendencyItems } from '@/components/report/sheet-model'
import { MapSection, VetoSection } from '@/components/report/sheet-sections'
import type { useLinks } from '@/hooks/use-links'
import type { SheetPicks } from '@/lib/report/sheet-picks'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children?: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}))
const links = vi.hoisted(
  () => () =>
    new Proxy(
      {},
      {
        get:
          (_, kind: string) =>
          (...at: string[]) => ({ to: [kind, ...at].join('/') }),
      },
    ),
)
vi.mock('@/hooks/use-lineup', async () => (await import('../lineup-mock')).everyone)
vi.mock('@/hooks/use-links', () => ({ useLinks: links }))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useMapsOperator: () => ({ data: undefined }),
}))
vi.mock('@/components/map/map-floor', () => ({ MapFloor: () => null, MapNames: () => null }))

afterEach(cleanup)

const share = { count: 9, total: 18 }
const map = {
  map: 'lotus',
  veto: { bans: share },
  comp: { comp: ['jett'] },
  defaults: [{ agent: 'sage', ability: 'barrier-orb', side: 'defender', cell: 1, rounds: share }],
  operator: { main_holder: 'OXY', hold: share },
  post_plant: {},
  pistol: {},
} as unknown as SheetMap

const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href')

it('opens the map, its agents and its abilities', () => {
  render(<VetoSection maps={[map]} />)
  expect(href('Lotus')).toBe('map/lotus')
  cleanup()
  render(<MapSection m={map} team="c9" />)
  expect(href('Lotus')).toBe('map/lotus')
  expect(href('Jett')).toBe('agent/jett/lotus')
  expect(href('Rounds with the Operator, OXY')).toBe('player/OXY/lotus')
  expect(href('Barrier orb')).toBe('ability/barrier-orb/lotus')
})

it('opens the holder, the ability and our own counter from the main calls', () => {
  const picks = {
    likelyBan: map,
    top: { map: 'lotus', agent: 'sage', ability: 'barrier-orb', side: 'defender', early: share },
    operator: { map: 'lotus', hold: share, operator: { main_holder: 'OXY' } },
    hit: {
      map: 'bind',
      ability: 'recon-bolt',
      clear_with: [{ ability: 'flashpoint', count: share }],
    },
  } as unknown as SheetPicks
  const all = links() as ReturnType<typeof useLinks>
  const items = tendencyItems(picks, { links: all, ourLinks: all })
  expect(items.map((i) => i.link?.to)).toEqual([
    'map/lotus',
    'ability/barrier-orb/lotus',
    'player/OXY/lotus',
    'ability/flashpoint/bind',
  ])
})
