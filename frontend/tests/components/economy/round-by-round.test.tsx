import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

const page = vi.hoisted(() => ({ maps: 0, counted: [] as number[] }))

vi.mock('@/hooks/address/use-pick', async () => {
  const { useState } = await import('react')
  return { useChoice: (_: string, options: [string, string][]) => useState(options[0][0]) }
})
vi.mock('@/hooks/address/use-links', () => ({ useLinks: () => ({ match: () => undefined }) }))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamList: () => ({ name: (s: string) => s, options: [] }),
}))
vi.mock('@/components/teams/team-badge', () => ({ TeamBadge: () => null }))
vi.mock('@/components/shared/charts/gap-chart', () => ({ GapChart: () => null }))
vi.mock('@/lib/stats/rounds', async (real) => ({
  ...(await real<object>()),
  roundShares: (maps: unknown[]) => {
    page.counted.push(maps.length)
    return []
  },
}))
vi.mock('@/api/generated', async (real) => ({
  ...(await real<object>()),
  useHistory: () => ({
    data: {
      status: 200,
      data: {
        matches: Array.from({ length: page.maps }, (_, i) => ({
          key: `m${i}`,
          date: '2026-01-01',
          opponent: 'nrg',
          games: [{ map: 'lotus', won: true, score: { count: 13, total: 20 }, rounds: [{}] }],
        })),
      },
    },
  }),
}))

import { RoundByRound } from '@/components/economy/round-by-round'

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

it('counts all maps, or the last 5, 10 or 20, and offers only what there is', () => {
  page.maps = 30
  const { unmount } = render(<RoundByRound team="c9" />)
  expect(page.counted.at(-1)).toBe(30)
  fireEvent.click(screen.getByRole('button', { name: 'Last 20' }))
  expect(page.counted.at(-1)).toBe(20)
  expect(screen.getByText(/Counted from 20 maps/)).toBeTruthy()
  expect(screen.getAllByRole('listitem')).toHaveLength(5)
  unmount()
  page.maps = 10
  render(<RoundByRound team="c9" />)
  expect(screen.getAllByRole('button', { name: /^(All|Last)/ }).map((b) => b.textContent)).toEqual([
    'All',
    'Last 5',
  ])
})
