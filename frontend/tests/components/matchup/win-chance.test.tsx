import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { AccuracyKind } from '@/api/generated'
import { WinChance } from '@/components/matchup/win-chance'
import { ALL_GAMES } from '@/lib/nav/window'

vi.mock('@tanstack/react-router', async (real) => ({
  ...(await real<object>()),
  Link: ({ children, search }: { children?: ReactNode; search?: object }) => (
    <a data-search={JSON.stringify(search)}>{children}</a>
  ),
}))
const { asked } = vi.hoisted(() => ({ asked: [] as unknown[] }))
vi.mock('@/api/generated', async (real) => ({
  ...(await real<object>()),
  usePlayers: (_: string, params: unknown) => {
    asked.push(params)
    return {}
  },
}))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamList: () => ({ name: (s: string) => s }),
  usePageSearch: () => ({ vs: 'b', gone: 'bind' }),
}))
vi.mock('@/hooks/data/use-accuracy', () => ({ useAccuracyRows: () => ({ pending: true }) }))
vi.mock('@/components/shared/layout/names', () => ({
  TeamName: ({ slug }: { slug: string }) => slug,
}))

it('shows both records, and says so when there are too few maps for a chance', () => {
  const records = { a: { count: 12, total: 20 }, b: { count: 5, total: 20 } }
  const line = (kind: AccuracyKind) =>
    render(<WinChance w={{ chance: 60, kind, records }} team="a" opponent="b" />).container
      .textContent
  expect(line(AccuracyKind.win_estimate)).toContain('b won25%5/20 maps')
  expect(line(AccuracyKind.win_estimate_under_ready)).toContain('Not enough maps')
})

it('calls a gap under 15 points about the same', () => {
  const text = (won: number) =>
    render(
      <WinChance
        w={{
          chance: 50,
          kind: AccuracyKind.win_estimate,
          records: { a: { count: won, total: 100 }, b: { count: 40, total: 100 } },
        }}
        team="a"
        opponent="b"
      />,
    ).container.textContent
  expect(text(54)).toContain('Both win about as many of their maps.')
  expect(text(55)).toContain('a wins more of its maps.')
})

it('says it keeps to all games only while a window is chosen', () => {
  const w = { chance: 50, kind: AccuracyKind.win_estimate, records: {} }
  const text = (window?: string) =>
    render(<WinChance w={w} team="a" opponent="b" window={window} />).container.textContent
  expect(text('2026')).toContain('All games')
  expect(text(ALL_GAMES)).not.toContain('All games')
})

it('keeps the veto steps in the address on the way to the veto', () => {
  const w = { chance: 50, kind: AccuracyKind.win_estimate, records: {} }
  const view = render(<WinChance w={w} team="a" opponent="b" />)
  expect(view.getByText('Plan the maps').closest('a')!.dataset.search).toContain('bind')
})

it('reads the leaders over all games, whatever window is chosen', () => {
  asked.length = 0
  const w = { chance: 50, kind: AccuracyKind.win_estimate, records: {} }
  render(<WinChance w={w} team="a" opponent="b" window="2026" />)
  expect(asked).toEqual([{ window: WindowKind.all }, { window: WindowKind.all }])
})
