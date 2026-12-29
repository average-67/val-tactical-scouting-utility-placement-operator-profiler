import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { AbilityRow, Spot, UtilityLayer } from '@/api/generated'
import { SpotDetail } from '@/components/spots/spot-detail'
import { CombosBlock, TimeBlock } from '@/components/utility/utility-extra'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children?: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}))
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

afterEach(cleanup)

const share = { count: 9, total: 18 }
const rows = [
  { cls: 'flash', ability: 'flashpoint', agent: 'breach', rounds: share, games: [1] },
  { cls: 'wall', ability: 'barrier-orb', agent: 'sage', rounds: share },
] as unknown as AbilityRow[]
const layer = {
  by_time: [{ kind: 'flash', start: 0, end: 20, rounds_with: share }],
  combos: [{ combo: 'flash_wall', rounds: share }],
} as unknown as UtilityLayer

const to = () => screen.getAllByRole('link').map((a) => a.getAttribute('href'))

it('opens a kind from the times and each ability from a combo', () => {
  render(<TimeBlock layer={layer} rows={rows} map="bind" />)
  expect(to()).toEqual(['kind/flash/bind'])
  cleanup()
  render(<CombosBlock layer={layer} rows={rows} map="bind" />)
  expect(to()).toEqual(['ability/flashpoint/bind', 'ability/barrier-orb/bind'])
})

it('opens the ability of a pinned spot', () => {
  const s = { agent: 'breach', ability: 'flashpoint', side: 'attacker', rounds: share, maps: share }
  render(<SpotDetail s={s as unknown as Spot} ability={rows[0]} map="bind" />)
  expect(to()).toEqual(['ability/flashpoint/bind'])
})
