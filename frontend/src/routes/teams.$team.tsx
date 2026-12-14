import type { QueryClient } from '@tanstack/react-query'
import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { getOutlineQueryOptions, getOverviewQueryOptions } from '@/api/generated'
import { NotFound, TeamLayoutError, TeamNotFound } from '@/components/scout/error-screens'
import { FEATURED, pageOf } from '@/lib/nav'
import { loadTeams } from '@/lib/load-teams'
import { renameOpponent } from '@/lib/page-search'
import { staleUnlessOk } from '@/lib/query'
import { TeamLayout } from '@/components/scout/team-layout'

const MAP_PAGES: readonly (string | undefined)[] = ['spots', 'utility']

function prefetchMap(queryClient: QueryClient, team: string, pathname: string, search: { window?: string; map?: string; against?: string }) {
  if (!MAP_PAGES.includes(pageOf(pathname)) || search.against) return
  const outline = (map: string) => queryClient.prefetchQuery({ ...getOutlineQueryOptions(map), staleTime: staleUnlessOk(Infinity) })
  if (search.map) return void outline(search.map)
  void queryClient.prefetchQuery(getOverviewQueryOptions(team, { window: search.window })).then(() => {
    const answer = queryClient.getQueryData(getOverviewQueryOptions(team, { window: search.window }).queryKey)
    const top = answer?.status === 200 ? [...answer.data.maps].sort((a, b) => b.rounds.n - a.rounds.n)[0]?.map : undefined
    if (top) void outline(top)
  })
}

export const Route = createFileRoute('/teams/$team')({
  beforeLoad: async ({ params, context, location }) => {
    if ('opponent' in location.search) throw redirect({ to: location.pathname as never, search: renameOpponent(pageOf(location.pathname), location.search) as never, replace: true })
    prefetchMap(context.queryClient, params.team, location.pathname, location.search as { window?: string; map?: string; against?: string })
    const teams = await loadTeams(context.queryClient)
    if (!teams.some((t) => t.slug === params.team)) throw notFound({ data: { team: params.team } })
  },
  errorComponent: TeamLayoutError,
  notFoundComponent: ({ data }) => (data ? <TeamNotFound /> : <NotFound tools={FEATURED} />),
  component: TeamLayout,
})
