import { useLocation, useMatch, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useFilterValues, useTeams } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { chooseTarget, pageOf } from '@/lib/nav/nav'
import type { PageSearch } from '@/lib/nav/page-search'
import { useTeamAsk } from '@/lib/teams/team-dialog'
import { teamTag } from '@/lib/teams/team-tag'
import type { TeamOption } from '@/lib/teams/team-option'

export function useTeamList() {
  const list = ok(useTeams().data) ?? []
  const options: TeamOption[] = list.map((t) => ({
    slug: t.slug,
    name: t.name,
    tag: t.tag || teamTag(t.name),
    sub: `${t.wins}/${t.games} maps won`,
    group: t.league,
    tags:
      t.series.hidden || t.series.n === 0
        ? [t.league]
        : [t.league, `${t.series.x}/${t.series.n} series won`],
  }))
  return { list, options, name: (slug: string) => list.find((t) => t.slug === slug)?.name ?? slug }
}

export function useRouteTeam() {
  return useParams({ strict: false }).team
}

export function usePageSearch() {
  return useSearch({ strict: false }) as PageSearch
}

export function useScouting() {
  const slug = useRouteTeam()
  const search = usePageSearch()
  const { list } = useTeamList()
  const filters = useFilterValues(slug ?? '', undefined, { query: { enabled: !!slug } })
  const f = ok(filters.data)
  const team = list.find((t) => t.slug === slug)
  const start = !!useMatch({ from: '/teams/$team/', shouldThrow: false })
  const window = search.window ?? (start ? 'all' : f?.meta?.value)
  return { slug, search, list, f, team, window }
}

export function useTeamOption(slug?: string): TeamOption | undefined {
  return useTeamList().options.find((t) => t.slug === slug)
}

export function useChooseTeam() {
  const { window } = usePageSearch()
  const page = useLocation({ select: (l) => pageOf(l.pathname) })
  const navigate = useNavigate()
  return () => navigate(chooseTarget(page, { window }))
}

export const useTeamAsker = () => ({ teams: useTeamList().options, ask: useTeamAsk((s) => s.ask) })
