import { useNavigate, useSearch } from '@tanstack/react-router'
import { useFilterValues, useTeams } from '@/api/generated'
import { ok } from '@/lib/api'
import { teamTag } from '@/lib/team-tag'
import { useTeamAsk } from '@/lib/team-dialog'
import type { TeamOption } from './team-picker'

export function useTeamList() {
  const list = ok(useTeams().data) ?? []
  const options: TeamOption[] = list.map((t) => ({ slug: t.slug, name: t.name, tag: t.tag || teamTag(t.name), sub: `${t.wins}/${t.games} maps won`, group: t.league, tags: t.series.hidden || t.series.n === 0 ? [t.league] : [t.league, `${t.series.x}/${t.series.n} series won`] }))
  return { list, options, name: (slug: string) => list.find((t) => t.slug === slug)?.name ?? slug }
}

export function useScouting() {
  const search = useSearch({ from: '__root__' })
  const { list } = useTeamList()
  const filters = useFilterValues(search.team, undefined, { query: { enabled: !!search.team } })
  const f = ok(filters.data)
  const team = list.find((t) => t.slug === search.team)
  const window = search.window ?? f?.meta?.value ?? 'all'
  return { search, list, f, team, window }
}

/** One team's chooser option (tag, name, sample) by slug. */
export function useTeamOption(slug?: string): TeamOption | undefined {
  return useTeamList().options.find((t) => t.slug === slug)
}

export function useChooseTeam() {
  const { search } = useScouting()
  const navigate = useNavigate()
  const ask = useTeamAsk((s) => s.ask)
  return () => ask({ title: 'Who are you scouting?', hint: 'Every page then shows this team.', current: search.team, onPick: (team) => navigate({ to: '.', search: { ...search, team, window: undefined } }) })
}
