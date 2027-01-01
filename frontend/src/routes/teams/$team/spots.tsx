import { createFileRoute, redirect } from '@tanstack/react-router'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'

export const Route = createFileRoute('/teams/$team/spots')({
  validateSearch: pageSearch(...PAGE_KEYS.spots),
  beforeLoad: ({ params, search }) => {
    throw redirect({ to: '/teams/$team/utility', params, search, replace: true })
  },
})
