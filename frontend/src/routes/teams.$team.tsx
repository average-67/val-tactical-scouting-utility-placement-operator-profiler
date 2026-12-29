import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { getOverviewQueryOptions } from '@/api/generated'
import { TeamLayoutError } from '@/components/errors/api-down'
import { NotFound, TeamNotFound } from '@/components/errors/not-found'
import { FEATURED, pageOf, tabOf, teamTarget } from '@/lib/nav/nav'
import { loadTeams } from '@/lib/query/load-teams'
import { oldReplay, renameOpponent, searchFor } from '@/lib/nav/page-search'
import { TeamLayout } from '@/components/app/team-layout'
import { Skeleton } from '@/components/ui/skeleton'

const MAP_PAGES: readonly (string | undefined)[] = ['spots', 'utility']
const OLD_MATCH_PAGES: readonly (string | undefined)[] = ['start', 'utility', 'matchup']

export const Route = createFileRoute('/teams/$team')({
  beforeLoad: async ({ params, context, location }) => {
    if ('opponent' in location.search)
      throw redirect({
        to: location.pathname,
        search: renameOpponent(pageOf(location.pathname), location.search),
        replace: true,
      })
    if ('match' in location.search && OLD_MATCH_PAGES.includes(tabOf(location.pathname)))
      throw redirect({
        ...teamTarget(params.team, 'match', searchFor('match', location.search)),
        replace: true,
      })
    const past = tabOf(location.pathname) === 'veto' && oldReplay(location.search)
    if (past)
      throw redirect({
        ...teamTarget(params.team, 'match', searchFor('match', past)),
        replace: true,
      })
    const search = location.search as { window?: string; map?: string; against?: string }
    if (MAP_PAGES.includes(pageOf(location.pathname)) && !search.map && !search.against)
      void context.queryClient.prefetchQuery(
        getOverviewQueryOptions(params.team, { window: search.window }),
      )
    const teams = await loadTeams(context.queryClient)
    if (!teams.some((t) => t.slug === params.team)) throw notFound({ data: { team: params.team } })
  },
  pendingMs: 200,
  pendingMinMs: 0,
  pendingComponent: () => (
    <div role="status" aria-label="Loading team" className="space-y-(--g)">
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-80 w-full" />
    </div>
  ),
  errorComponent: TeamLayoutError,
  notFoundComponent: ({ data }) => (data ? <TeamNotFound /> : <NotFound tools={FEATURED} />),
  component: TeamLayout,
})
