import type { ReactNode } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { OperatorOut } from '@/api/generated'

vi.mock('@/hooks/address/use-place', () => ({ useCountry: () => undefined }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children?: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock('@/hooks/data/use-lineup', async () => (await import('../../helpers/lineup-mock')).everyone)
vi.mock('@/hooks/address/use-links', () => ({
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

import { LastHoldersBlock } from '@/components/operator/operator-extras'

afterEach(cleanup)

const share = { count: 3, total: 9 }
const o = {
  last_holder: [
    { agent: 'jett', player: 'Ace', maps: share, last_map_holder: true },
    { agent: 'chamber', player: 'Bo', maps: share, last_map_holder: false },
  ],
} as unknown as OperatorOut

it('counts the maps for the agent, not for the player who had it last', () => {
  const { container } = render(<LastHoldersBlock o={o} gun="Odin" />)
  const line = container.querySelector<HTMLElement>('ul li [data-tip]')
  expect(line?.textContent).toMatch(/Ace.*3\/9 maps/)
  expect(line?.dataset.tip).toContain('Maps Jett held it\n33%, 3/9 maps')
  expect(line?.dataset.tip).toContain('Also on their latest map with the Odin')
})

it('leaves the block out for one agent alone', () => {
  const one = { last_holder: o.last_holder!.slice(0, 1) } as unknown as OperatorOut
  expect(render(<LastHoldersBlock o={one} gun="Odin" />).container.innerHTML).toBe('')
})
