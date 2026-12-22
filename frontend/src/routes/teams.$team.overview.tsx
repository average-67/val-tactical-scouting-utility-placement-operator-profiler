import { createFileRoute, redirect } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'

export const Route = createFileRoute('/teams/$team/overview')({
  validateSearch: pageSearch('window'),
  beforeLoad: ({ params, search }) => {
    throw redirect({ to: '/teams/$team/economy', params, search, replace: true })
  },
})
