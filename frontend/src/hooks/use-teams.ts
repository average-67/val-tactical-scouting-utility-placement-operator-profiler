import { useMatch, useParams, useSearch } from '@tanstack/react-router'
import { useFilterValues, useTeams } from '@/api/generated'
import { WindowKind } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import type { PageSearch } from '@/lib/nav/page-search'
import { teamTag } from '@/lib/teams/team-tag'
import type { TeamOption } from '@/lib/teams/team-option'

export function useTeamList() {
  const list = ok(useTeams().data) ?? []
  const options: TeamOption[] = list.map((t) => ({
    slug: t.slug,
    name: t.name,
    tag: t.tag || teamTag(t.name),
    sub: `${t.all_games} ${t.all_games === 1 ? 'map' : 'maps'} · ${t.series.total} series`,
    group: t.competition,
    country: t.country,
    region: t.region,
    tags:
      t.series.total === 0
        ? [t.competition]
        : [t.competition, `${t.series.count} of ${t.series.total} series won`],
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
  const window = search.window ?? (start ? WindowKind.all : f?.window.key)
  return { slug, search, list, f, team, window }
}

export function useTeamOption(slug?: string): TeamOption | undefined {
  return useTeamList().options.find((t) => t.slug === slug)
}
