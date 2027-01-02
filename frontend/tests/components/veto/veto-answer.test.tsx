import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { VetoOut } from '@/api/generated'

vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useOverview: () => ({ data: undefined }),
  useHistory: () => ({ data: undefined }),
}))
vi.mock('@/hooks/address/use-links', () => ({ useLinks: () => ({}) }))
vi.mock('@/hooks/data/use-teams', () => ({ useTeamList: () => ({ name: (s: string) => s }) }))

import { useVetoTiles } from '@/components/veto/veto-answer'

afterEach(cleanup)

const Tiles = ({ total }: { total: number }) => {
  const share = { count: 0, total }
  const map = { map: 'split', bans: share, first_bans: share, picks: share, decider: share }
  return useVetoTiles({ team: 'a', veto: { maps: [map] } as unknown as VetoOut })
}

it('says too few series until enough were read for a pattern', () => {
  render(<Tiles total={2} />)
  expect(screen.getByText('Too few series')).toBeTruthy()
  expect(screen.getByText('Only 2 series so far.')).toBeTruthy()
  cleanup()
  render(<Tiles total={9} />)
  expect(screen.getByText('No pattern yet')).toBeTruthy()
})
