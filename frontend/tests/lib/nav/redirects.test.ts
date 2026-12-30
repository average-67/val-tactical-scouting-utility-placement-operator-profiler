import { QueryClient } from '@tanstack/react-query'
import { createMemoryHistory, createRouter } from '@tanstack/react-router'
import { expect, it, vi } from 'vitest'
import { APP } from '@/lib/game/app'
import { CLOUD9 } from '@/lib/teams/team-option'

const known = vi.hoisted(() => ['a', 'b'])

vi.mock('@/lib/query/load-teams', () => ({
  TeamListFailed: class extends Error {},
  loadTeams: async () => known.map((slug) => ({ slug })),
}))

vi.setConfig({ testTimeout: 20_000 })

const { routeTree } = await import('@/routeTree.gen')

async function open(url: string) {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [url] }),
    context: { queryClient: new QueryClient() },
  })
  await router.load()
  await vi.waitFor(() => expect(router.state.status).toBe('idle'))
  return router.state.location
}

it('/ opens on Cloud9 against the opponent it met most, once both are known', async () => {
  expect((await open('/')).pathname).toBe('/teams')
  known.push(CLOUD9, APP.rival)
  const { pathname, search } = await open('/')
  expect(pathname).toBe(`/teams/${APP.rival}`)
  expect(search).toMatchObject({ vs: CLOUD9 })
  expect((await open('/?team=b')).pathname).toBe('/teams/b')
})

it('an old veto replay link opens the match page', async () => {
  const { pathname, search } = await open('/teams/a/veto?replay=77')
  expect(pathname).toBe('/teams/a/match')
  expect(search).toMatchObject({ match: '77' })
})
