import type { QueryClient } from '@tanstack/react-query'
import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { getOutlineQueryOptions, getOverviewQueryOptions } from '@/api/generated'
import { TeamLayoutError } from '@/components/errors/api-down'
import { NotFound, TeamNotFound } from '@/components/errors/not-found'
import { FEATURED, pageOf } from '@/lib/nav/nav'
import { loadTeams } from '@/lib/query/load-teams'
import { renameOpponent } from '@/lib/nav/page-search'
import { topOverviewMap } from '@/hooks/page-scope'
import { staleUnlessOk } from '@/lib/query/query'
import { TeamLayout } from '@/components/app/team-layout'

const MAP_PAGES: readonly (string | undefined)[] = ['spots', 'utility']

function prefetchMap(
  queryClient: QueryClient,
  team: string,
  pathname: string,
  search: { window?: string; map?: string; against?: string },
) {
  if (!MAP_PAGES.includes(pageOf(pathname)) || search.against) return
  const outline = (map: string) =>
    queryClient.prefetchQuery({
      ...getOutlineQueryOptions(map),
      staleTime: staleUnlessOk(Infinity),
    })
  if (search.map) return void outline(search.map)
  void queryClient.fetchQuery(getOverviewQueryOptions(team, { window: search.window })).then(
    (answer) => {
      const top = answer.status === 200 ? topOverviewMap(answer.data.maps) : undefined
      if (top) void outline(top)
    },
    () => undefined,
  )
}

export const Route = createFileRoute('/teams/$team')({
  beforeLoad: async ({ params, context, location }) => {
    if ('opponent' in location.search)
      throw redirect({
        to: location.pathname,
        search: renameOpponent(pageOf(location.pathname), location.search),
        replace: true,
      })
    prefetchMap(
      context.queryClient,
      params.team,
      location.pathname,
      location.search as { window?: string; map?: string; against?: string },
    )
    const teams = await loadTeams(context.queryClient)
    if (!teams.some((t) => t.slug === params.team)) throw notFound({ data: { team: params.team } })
  },
  errorComponent: TeamLayoutError,
  notFoundComponent: ({ data }) => (data ? <TeamNotFound /> : <NotFound tools={FEATURED} />),
  component: TeamLayout,
})
