import { useMatches, useParams, useSearch } from '@tanstack/react-router'
import { useTeams } from '@/api/generated'
import { tabOf } from '@/lib/nav/nav'
import { WindowKind } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import type { PageSearch } from '@/lib/nav/page-search'
import { teamTag } from '@/lib/teams/team-tag'
import { topFirst, type TeamOption } from '@/lib/teams/team-option'
import { unitCount } from '@/lib/text/units'

export function useTeamList() {
  const list = ok(useTeams().data) ?? []
  const options: TeamOption[] = topFirst(
    list.map((t) => ({
      slug: t.slug,
      name: t.name,
      tag: t.tag || teamTag(t.name),
      sub: `${unitCount(t.all_games)}, ${t.series.total}\u00a0series`,
      group: t.competition,
      games: t.all_games,
      series: t.series.total,
      country: t.country,
      region: t.region,
      tags:
        t.series.total === 0
          ? [t.competition]
          : [t.competition, `${t.series.count}/${t.series.total} series won`],
    })),
  )
  return { list, options, name: (slug: string) => list.find((t) => t.slug === slug)?.name ?? slug }
}

/** False for a team with results only: no page about its play inside a game has anything to show. */
export function useDetail(slug?: string) {
  return useTeamList().list.find((t) => t.slug === slug)?.detail ?? true
}

/** The open page, also outside of it, as at the foot of the app. */
export const useTab = () => tabOf(useMatches({ select: (open) => open.at(-1)?.fullPath ?? '' }))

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
  const team = list.find((t) => t.slug === slug)
  return { slug, search, list, team, window: search.window ?? WindowKind.all }
}

export function useTeamOption(slug?: string): TeamOption | undefined {
  return useTeamList().options.find((t) => t.slug === slug)
}
