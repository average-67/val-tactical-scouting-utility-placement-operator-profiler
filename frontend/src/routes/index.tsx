import { createFileRoute, redirect } from '@tanstack/react-router'
import { chooseTarget, teamTarget } from '@/lib/nav'
import { dropTeam, renameOpponent } from '@/lib/page-search'
import { getSavedTeam } from '@/lib/saved-team'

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
