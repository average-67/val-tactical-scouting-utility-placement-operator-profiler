import { render, screen } from '@testing-library/react'
import { type ComponentType, Suspense, useState } from 'react'
import { expect, it, vi } from 'vitest'
import { Route } from '@/routes/teams/$team/forecast'

const at = vi.hoisted(() => ({ team: 'a' }))

vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<object>()),
  useNavigate: () => () => {},
  createFileRoute: () => (options: object) => ({
    options,
    useParams: () => ({ team: at.team }),
    useSearch: () => ({}),
  }),
}))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useHistory: () => ({
    data: { status: 200, data: { matches: [{ key: 'k', opponent: 'o', replay: true }] } },
  }),
  useReplay: () => ({ data: { status: 200, data: { key: 'k', steps: [], maps: [] } } }),
  useOverview: () => ({
    data: { status: 200, data: { maps: [{ map: 'haven', rounds: { total: 9 } }] } },
  }),
  useSpots: () => ({ data: { status: 200, data: {} } }),
}))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamList: () => ({ name: (slug: string) => slug }),
  useDetail: () => true,
}))
vi.mock('@/lib/forecast/hunts', () => ({ hunts: () => [1] }))
vi.mock('@/lib/veto/turns', () => ({ vetoTurns: () => [1] }))
vi.mock('@/components/filters/select', () => ({ Select: () => null }))
vi.mock('@/components/forecast/score-tile', () => ({ ScoreTile: () => null }))
vi.mock('@/components/dash/last-matches', () => ({ LastMatches: () => null }))
vi.mock('@/components/page-head/page-head', () => ({ PageHead: () => null, Status: () => null }))
vi.mock('@/components/forecast/call-veto', () => ({
  CallVeto: ({ team }: { team: string }) => <p>veto of {useState(team)[0]}</p>,
}))
vi.mock('@/components/forecast/find-utility', () => ({
  FindUtility: ({ team }: { team: string }) => <p>marks of {useState(team)[0]}</p>,
}))

const Forecast = (Route.options as { component: ComponentType & { preload?: () => Promise<void> } })
  .component
await Forecast.preload?.()

it('keeps no call of one team when the address names another', async () => {
  const view = () => (
    <Suspense>
      <Forecast />
    </Suspense>
  )
  const page = render(view())
  expect(await screen.findByText('veto of a')).toBeTruthy()
  expect(screen.getByText('marks of a')).toBeTruthy()
  at.team = 'b'
  page.rerender(view())
  expect(screen.getByText('veto of b')).toBeTruthy()
  expect(screen.getByText('marks of b')).toBeTruthy()
})
