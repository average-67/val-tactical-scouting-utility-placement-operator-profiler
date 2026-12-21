import { createFileRoute, redirect } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'

// The old Maps and economy page: its maps went to Start, its buys to Economy.
export const Route = createFileRoute('/teams/$team/overview')({
  validateSearch: pageSearch('window'),
  beforeLoad: ({ params, search }) => {
    throw redirect({ to: '/teams/$team/economy', params, search, replace: true })
  },
})
