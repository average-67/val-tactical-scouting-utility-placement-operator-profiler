import { useMatches, useParams, useSearch } from '@tanstack/react-router'
import { type TeamEntry, useTeams } from '@/api/generated'
import { tabOf } from '@/lib/nav/nav'
import { ALL_GAMES } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import type { PageSearch } from '@/lib/nav/page-search'
import { teamTag } from '@/lib/teams/team-tag'
import { topFirst, type TeamOption } from '@/lib/teams/team-option'
import { unitCount } from '@/lib/text/units'

const wordsOf = (slug: string) => slug.replaceAll('-', ' ').replace(/\b\w/g, (c) => c.toUpperCase())

const built = new WeakMap<TeamEntry[], TeamOption[]>()

function optionsOf(list: TeamEntry[]) {
  const kept = built.get(list)
  if (kept) return kept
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
  built.set(list, options)
  return options
}

export function useTeamList() {
  const list = ok(useTeams().data) ?? []
  const options = optionsOf(list)
  return {
    list,
    options,
    name: (slug: string) => list.find((t) => t.slug === slug)?.name ?? wordsOf(slug),
  }
}

export function useDetail(slug?: string) {
  return useTeamList().list.find((t) => t.slug === slug)?.detail ?? true
}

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
  return { slug, search, list, team, window: search.window ?? ALL_GAMES }
}

export function useTeamOption(slug?: string): TeamOption | undefined {
  return useTeamList().options.find((t) => t.slug === slug)
}
