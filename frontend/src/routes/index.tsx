import { createFileRoute, redirect } from '@tanstack/react-router'
import { chooseTarget, teamTarget } from '@/lib/nav/nav'
import { dropTeam, renameOpponent } from '@/lib/nav/page-search'
import { getSavedTeam } from '@/lib/teams/saved-team'

export const Route = createFileRoute('/')({
  validateSearch: (raw: Record<string, unknown>) => raw,
  beforeLoad: ({ search }) => {
    const team = typeof search.team === 'string' && search.team ? search.team : getSavedTeam()
    const rest = renameOpponent(undefined, dropTeam(search))
    throw redirect({
      ...(team ? teamTarget(team, undefined, rest) : chooseTarget(undefined, rest)),
      replace: true,
    })
  },
})
