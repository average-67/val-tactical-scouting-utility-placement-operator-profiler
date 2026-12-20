import { createFileRoute, redirect } from '@tanstack/react-router'
import { chooseTarget, teamTarget } from '@/lib/nav/nav'
import { dropTeam, renameOpponent } from '@/lib/nav/page-search'

export const Route = createFileRoute('/')({
  validateSearch: (raw: Record<string, unknown>) => raw,
  beforeLoad: ({ search }) => {
    // `/` opens the team list; only an explicit ?team= goes straight to a team
    const team = typeof search.team === 'string' && search.team ? search.team : null
    const rest = renameOpponent(undefined, dropTeam(search))
    throw redirect({
      ...(team ? teamTarget(team, undefined, rest) : chooseTarget(undefined, rest)),
      replace: true,
    })
  },
})
