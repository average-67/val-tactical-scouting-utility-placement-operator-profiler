import type { ReactNode } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

const at = vi.hoisted(() => ({ asked: [] as string[], picked: '' as string | undefined }))
const ok = (data: unknown) => ({ data: { status: 200, data } })
const hold = (map: string, count: number, total: number) => ({ map, hold: { count, total } })

vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useOperator: () =>
    ok({ by_map: [hold('haven', 60, 180), hold('lotus', 4, 289), hold('split', 30, 90)] }),
  useMapsOperator: (_: string, { map }: { map: string }) => {
    at.asked.push(map)
    return ok({ windows: [], league: [] })
  },
  useMapsPositions: () => ok({ layer: { cells: [] } }),
}))
vi.mock('@/components/operator/operator-data', () => ({ windowLayers: () => [] }))
vi.mock('@/hooks/data/use-accuracy', () => ({ useAccuracyRows: () => ({ row: () => undefined }) }))
vi.mock('@/hooks/address/use-links', () => ({
  useLinks: () => ({ gun: () => ({ to: '/', label: 'Weapons' }) }),
}))
vi.mock('@/hooks/address/use-pick', () => ({
  usePickMap: () => (map?: string) => (at.picked = map),
}))
vi.mock('@/components/shared/layout/go', () => ({
  GoLink: ({ children }: { children: ReactNode }) => children,
  GoSign: () => null,
}))
vi.mock('@/lib/map/layer', async (original) => ({
  ...(await original<object>()),
  cells: () => [],
}))

import { OperatorPlan } from '@/components/start/map-plans'

beforeEach(() => {
  at.asked = []
  at.picked = ''
})

it.each([
  ['the most played map where they use it', {}, 'haven'],
  ['the planned map', { plan: 'haven' }, 'haven'],
  ['no planned map with too few rounds', { plan: 'split' }, 'haven'],
  ['the chosen map before all', { plan: 'haven', map: 'split' }, 'split'],
])('shows %s', (_, maps, shown) => {
  render(<OperatorPlan team="cloud9" window="all" {...maps} />)
  expect(at.asked).toContain(shown)
})

it('offers the maps where they use it, most often first, and picks one', () => {
  render(<OperatorPlan team="cloud9" window="all" map="lotus" />)
  expect(screen.getByText(/hardly use it on Lotus: 4\/289 rounds/)).toBeTruthy()
  const offers = screen.getAllByRole('button', { name: /Haven|Split/ })
  expect(offers.map((b) => b.textContent)).toEqual([
    expect.stringContaining('Haven'),
    expect.stringContaining('Split'),
  ])
  fireEvent.click(offers[1]!)
  expect(at.picked).toBe('split')
})
