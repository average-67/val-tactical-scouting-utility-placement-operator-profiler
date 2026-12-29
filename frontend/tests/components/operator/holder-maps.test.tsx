import type { ReactNode } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { OperatorOut } from '@/api/generated'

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
vi.mock('@/hooks/use-accuracy', () => ({ useAccuracyRows: () => ({ row: () => undefined }) }))

import { AgentSelectBlock } from '@/components/operator/operator-extras'

afterEach(cleanup)

const share = { count: 3, total: 9 }
const o = {
  last_holder: [{ agent: 'jett', player: 'Ace', maps: share, last_map_holder: true }],
} as unknown as OperatorOut

it('counts the maps for the agent, not for the player who had it last', () => {
  const { container } = render(<AgentSelectBlock o={o} gun="Odin" />)
  const line = container.querySelector('ul.space-y-1 li')?.textContent
  expect(line).toContain('Ace had it last. Jett held it in')
  expect(line).toContain('their latest map with the Odin too')
  const to = [...container.querySelectorAll('ul.space-y-1 a')].map((a) => a.getAttribute('href'))
  expect(to).toEqual(['player/Ace/', 'agent/jett/'])
})
