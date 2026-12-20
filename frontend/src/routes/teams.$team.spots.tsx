import { createFileRoute, redirect } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'

// One page for where they cast from: old links keep their map, side, agent and ability.
export const Route = createFileRoute('/teams/$team/spots')({
  validateSearch: pageSearch('window', 'map', 'side', 'agent', 'player', 'ability'),
  beforeLoad: ({ params, search }) => {
    throw redirect({ to: '/teams/$team/utility', params, search, replace: true })
  },
})
