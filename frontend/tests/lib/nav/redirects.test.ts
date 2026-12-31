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

it('an old veto link opens Maps with what was chosen there', async () => {
  const { pathname, search } = await open('/teams/a/veto?vs=b&chosen=lotus')
  expect(pathname).toBe('/teams/a/maps')
  expect(search).toMatchObject({ vs: 'b', chosen: 'lotus' })
  expect((await open('/veto?team=a')).pathname).toBe('/teams/a/maps')
})

it('an old link to a played veto opens it on Head to head', async () => {
  const { pathname, search, hash } = await open('/teams/a/veto?vs=b&gone=ascent,bind')
  expect([pathname, hash]).toEqual(['/teams/a/matchup', 'veto'])
  expect(search).toMatchObject({ vs: 'b', gone: 'ascent,bind' })
  const short = await open('/veto?team=a&vs=b&gone=ascent,bind')
  expect([short.pathname, short.search]).toEqual([pathname, search])
})
