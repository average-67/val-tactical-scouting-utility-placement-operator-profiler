import { createFileRoute, redirect } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'

// Counters is no longer a tab: the spot counters live on Head to head, bans on Maps.
export const Route = createFileRoute('/teams/$team/counters')({
  validateSearch: pageSearch('window', 'vs'),
  beforeLoad: ({ params, search }) => {
    throw redirect({ to: '/teams/$team/matchup', params, search, replace: true })
  },
})
