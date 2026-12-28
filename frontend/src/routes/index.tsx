import { createFileRoute, redirect } from '@tanstack/react-router'
import { APP } from '@/lib/game/app'
import { chooseTarget, teamTarget } from '@/lib/nav/nav'
import { dropTeam, renameOpponent, searchFor, teamOf } from '@/lib/nav/page-search'
import { loadTeams } from '@/lib/query/load-teams'
import { CLOUD9 } from '@/lib/teams/team-option'

export const Route = createFileRoute('/')({
  validateSearch: (raw: Record<string, unknown>) => raw,
  beforeLoad: async ({ search, context }) => {
    const rest = searchFor(undefined, renameOpponent(undefined, dropTeam(search)))
    const team = teamOf(search)
    if (team) throw redirect({ ...teamTarget(team, undefined, rest), replace: true })
    // the first page answers a question at once; without the two teams it is the list
    const teams = await loadTeams(context.queryClient).catch(() => [])
    const known = [CLOUD9, APP.rival].every((slug) => teams.some((t) => t.slug === slug))
    throw redirect({
      ...(known
        ? teamTarget(APP.rival, undefined, { ...rest, vs: CLOUD9 })
        : chooseTarget(undefined, rest)),
      replace: true,
    })
  },
})
