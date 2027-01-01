import { createFileRoute, redirect } from '@tanstack/react-router'
import { chooseTarget, teamTarget } from '@/lib/nav/nav'
import { dropTeam, renameOpponent, searchFor, teamOf } from '@/lib/nav/page-search'

export const Route = createFileRoute('/')({
  validateSearch: (raw: Record<string, unknown>) => raw,
  beforeLoad: ({ search }) => {
    const rest = searchFor(undefined, renameOpponent(undefined, dropTeam(search)))
    const team = teamOf(search)
    throw redirect({
      ...(team ? teamTarget(team, undefined, rest) : chooseTarget(undefined, rest)),
      replace: true,
    })
  },
})
