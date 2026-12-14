import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { NotFound, TeamLayoutError, TeamNotFound } from '@/components/scout/error-screens'
import { FEATURED, pageOf } from '@/lib/nav'
import { loadTeams } from '@/lib/load-teams'
import { renameOpponent } from '@/lib/page-search'
import { TeamLayout } from '@/components/scout/team-layout'

export const Route = createFileRoute('/teams/$team')({
  beforeLoad: async ({ params, context, location }) => {
    if ('opponent' in location.search) throw redirect({ to: location.pathname as never, search: renameOpponent(pageOf(location.pathname), location.search) as never, replace: true })
    const teams = await loadTeams(context.queryClient)
    if (!teams.some((t) => t.slug === params.team)) throw notFound({ data: { team: params.team } })
  },
  errorComponent: TeamLayoutError,
  notFoundComponent: ({ data }) => (data ? <TeamNotFound /> : <NotFound tools={FEATURED} />),
  component: TeamLayout,
})
