import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { DetailPlayer, Player } from '@/api/generated'
import { TradeGridBlock } from '@/components/players/fights/trade-grid'

vi.mock('@/hooks/address/use-links', () => ({ useLinks: () => ({ player: () => undefined }) }))
vi.mock('@/hooks/address/use-place', () => ({ useCountry: () => undefined }))
vi.stubGlobal('matchMedia', () => ({
  matches: false,
  addEventListener() {},
  removeEventListener() {},
}))

afterEach(cleanup)

const lineup = ['OXY', 'v1c', 'Xeppaa', 'Jackk'].map((name) => ({
  name,
  agents: [{ agent: 'jett' }],
})) as Player[]
const detailed = (name: string, deaths: number, trades: Record<string, number>): DetailPlayer => ({
  name,
  deaths,
  agent: 'jett',
  current: name !== 'mitch',
  trades: Object.entries(trades).map(([teammate, count]) => ({
    teammate,
    traded: { count, total: deaths },
  })),
  utility: { maps: 1, kinds: [] },
})

it('keeps the current players and leaves the boxes of one without round detail empty', () => {
  render(
    <TradeGridBlock
      lineup={lineup}
      five={[
        detailed('OXY', 40, { v1c: 6 }),
        detailed('v1c', 50, { OXY: 9 }),
        detailed('Xeppaa', 30, {}),
        detailed('mitch', 60, { OXY: 12 }),
      ]}
    />,
  )
  const names = screen.getAllByRole('columnheader').map((h) => h.textContent)
  expect(names).toEqual(['OXY', 'v1c', 'Xeppaa', 'Jackk'])
  const [, ...row] = screen.getByRole('rowheader', { name: /OXY/ }).parentElement!.children
  expect(row.map((c) => c.textContent)).toEqual(['', '9×6', '×No data yet', '×No data yet'])
  expect((row[3] as HTMLElement).dataset.tip).toBe('No data yet')
})

it('leaves every box empty when only former players have traded', () => {
  render(
    <TradeGridBlock
      lineup={lineup}
      five={[detailed('mitch', 60, { jakee: 12 }), detailed('jakee', 50, { mitch: 9 })]}
    />,
  )
  expect(screen.queryByText('mitch')).toBeNull()
  expect(screen.getAllByText('No data yet')).toHaveLength(12)
})

it('shows nothing without any trade, or without two players to compare', () => {
  const traded = [detailed('OXY', 40, { v1c: 6 }), detailed('v1c', 50, { OXY: 9 })]
  const { container, rerender } = render(<TradeGridBlock lineup={lineup} five={[]} />)
  expect(container.innerHTML).toBe('')
  rerender(<TradeGridBlock lineup={lineup.slice(0, 1)} five={traded} />)
  expect(container.innerHTML).toBe('')
})
