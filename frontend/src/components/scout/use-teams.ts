import { useTeams } from '@/api/generated'
import { ok } from '@/lib/api'
import { teamTag } from '@/lib/team-tag'
import type { TeamOption } from './team-picker'

export function useTeamList() {
  const list = ok(useTeams().data) ?? []
  const options: TeamOption[] = list.map((t) => ({ slug: t.slug, name: t.name, tag: t.tag || teamTag(t.name), sub: `${t.wins}/${t.games} maps won`, group: t.league, tags: t.series.hidden || t.series.n === 0 ? [t.league] : [t.league, `${t.series.x}/${t.series.n} series won`] }))
  return { list, options, name: (slug: string) => list.find((t) => t.slug === slug)?.name ?? slug }
}
