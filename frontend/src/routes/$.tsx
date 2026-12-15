import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { chooseTarget, isPage, teamTarget } from '@/lib/nav/nav'
import { dropTeam, renameOpponent } from '@/lib/nav/page-search'
import { getSavedTeam } from '@/lib/teams/saved-team'

const OLD_NAMES: Record<string, string> = {
  '/maps/utility': 'utility',
  '/summary': 'start',
  '/sheet': 'report',
}

export const Route = createFileRoute('/$')({
  validateSearch: (raw: Record<string, unknown>) => raw,
  beforeLoad: ({ location, search }) => {
    const path = location.pathname.replace(/\/+$/, '')
    if (path === '/method') throw redirect({ to: '/accuracy', replace: true })
    const name = OLD_NAMES[path] ?? path.slice(1)
    if (name !== 'start' && !isPage(name)) throw notFound()
    const page = isPage(name) ? name : undefined
    const team = typeof search.team === 'string' && search.team ? search.team : getSavedTeam()
    const rest = renameOpponent(page, dropTeam(search))
    throw redirect({
      ...(team ? teamTarget(team, page, rest) : chooseTarget(page, rest)),
      replace: true,
    })
  },
})
