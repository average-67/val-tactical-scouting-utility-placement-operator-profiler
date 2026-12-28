import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { OperatorOut } from '@/api/generated'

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
})
