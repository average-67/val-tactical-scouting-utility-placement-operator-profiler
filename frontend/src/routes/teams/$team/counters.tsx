import { createFileRoute, redirect } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'

export const Route = createFileRoute('/teams/$team/counters')({
  validateSearch: pageSearch('window', 'vs'),
  beforeLoad: ({ params, search }) => {
    throw redirect({ to: '/teams/$team/matchup', params, search, replace: true })
  },
})
