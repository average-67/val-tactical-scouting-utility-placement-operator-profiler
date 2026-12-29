import { render, screen } from '@testing-library/react'
import { type ComponentType, type ReactNode, Suspense } from 'react'
import { expect, it, vi } from 'vitest'
import type { MapReadiness } from '@/api/generated'
import { Route } from '@/routes/teams.$team.veto'

const answer = (data: unknown) => ({ isPending: false, data: { status: 200, data } })
const inside = ({ children }: { children?: ReactNode }) => children

vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<object>()),
  createFileRoute: () => (options: object) => ({
    options,
    useParams: () => ({ team: 'c9' }),
    useSearch: () => ({ vs: 'sen', first: 'opponent' }),
  }),
}))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useCounters: () => ({}),
  useOverview: () => ({}),
  useVeto: () => answer({ pool: ['pearl'], maps: [], after: [] }),
  useVetoPlan: (team: string) =>
    answer({
      pool: ['bind'],
      order: [],
      readiness: [{ map: `notes of ${team}`, lines_held: { count: 1, total: 2 } }],
    }),
}))
vi.mock('@/components/page-head/page-head', () => ({ PageHead: () => null, Status: () => null }))
vi.mock('@/components/shared/bento', () => ({ Bento: inside, Tile: inside }))
vi.mock('@/components/veto/veto-answer', () => ({
  useSeriesTiles: () => [],
  useVetoTiles: () => [],
}))
vi.mock('@/components/veto/veto-sections', () => ({
  AfterCard: () => null,
  MapsBlock: () => null,
  OrderBlock: ({ pool }: { pool: string[] }) => `room of ${pool.join()}. `,
}))
vi.mock('@/components/veto/veto-extra', () => ({
  AfterLostMapBlock: () => null,
  banFlags: () => [],
  NotesHeldBlock: ({ maps }: { maps: MapReadiness[] }) => maps.map((m) => m.map).join(),
  OpponentBansBlock: () => null,
}))

const { component: Veto } = Route.options as {
  component: ComponentType & { preload?: () => Promise<void> }
}
await Veto.preload?.()

it('plays the maps of the plan, and keeps our notes when they ban first', async () => {
  render(
    <Suspense>
      <Veto />
    </Suspense>,
  )
  expect(await screen.findByText('room of bind. notes of c9')).toBeTruthy()
})
