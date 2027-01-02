import { expect, it, vi } from 'vitest'
import { getOverviewQueryKey } from '@/api/generated'
import { Route } from '@/routes/teams/$team/route'

vi.mock('@/lib/query/load-teams', () => ({
  loadTeams: () => Promise.resolve([{ slug: 'a' }]),
}))

it('prefetches the overview under the key the map page asks for', async () => {
  const prefetchQuery = vi.fn()
  const beforeLoad = Route.options.beforeLoad as (at: object) => Promise<void>
  await beforeLoad({
    params: { team: 'a' },
    context: { queryClient: { prefetchQuery } },
    location: { pathname: '/teams/a/utility', search: {} },
  })
  expect(prefetchQuery.mock.lastCall?.[0].queryKey).toEqual(
    getOverviewQueryKey('a', { window: 'all' }),
  )
})
