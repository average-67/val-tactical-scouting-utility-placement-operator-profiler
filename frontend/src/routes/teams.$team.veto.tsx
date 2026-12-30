import { createFileRoute, redirect } from '@tanstack/react-router'
import { teamTarget, vetoTarget } from '@/lib/nav/nav'
import { oldReplay, searchFor } from '@/lib/nav/page-search'

export const Route = createFileRoute('/teams/$team/veto')({
  beforeLoad: ({ params: { team }, location: { search } }) => {
    const past = oldReplay(search)
    const played = searchFor('matchup', search)
    const to = past
      ? teamTarget(team, 'match', searchFor('match', past))
      : played.gone || played.first
        ? vetoTarget(team, played)
        : teamTarget(team, 'maps', search)
    throw redirect({ ...to, replace: true })
  },
})
