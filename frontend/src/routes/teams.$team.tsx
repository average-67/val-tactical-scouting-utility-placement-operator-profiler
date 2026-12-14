import { createFileRoute, notFound } from '@tanstack/react-router'
import { NotFound, TeamLayoutError, TeamNotFound } from '@/components/scout/error-screens'
import { FEATURED } from '@/lib/nav'
import { loadTeams } from '@/lib/load-teams'
import { TeamLayout } from '@/components/scout/team-layout'

export const Route = createFileRoute('/teams/$team')({
  beforeLoad: async ({ params, context }) => {
    const teams = await loadTeams(context.queryClient)
    if (!teams.some((t) => t.slug === params.team)) throw notFound({ data: { team: params.team } })
  },
  errorComponent: TeamLayoutError,
  notFoundComponent: ({ data }) => (data ? <TeamNotFound /> : <NotFound tools={FEATURED} />),
  component: TeamLayout,
})
