import { unitCount } from '@/lib/text/units'
import type { TeamOption } from './team-option'

export type Likely = Pick<TeamOption, 'slug' | 'name' | 'tag'> & { why: string }
export type Booked = { slug: string; why: string }

export function likelyOpponents(
  team: string,
  teams: TeamOption[],
  met: Map<string, number>,
  booked: Booked[] = [],
): Likely[] {
  const group = teams.find((t) => t.slug === team)?.group
  const times = (t: TeamOption) => met.get(t.slug) ?? 0
  const near = (t: TeamOption) => Number(t.group === group)
  const next = booked.filter((b, i) => booked.findIndex((o) => o.slug === b.slug) === i)
  const planned = next.flatMap(({ slug, why }) => {
    const found = teams.find((t) => t.slug === slug)
    return found ? [{ ...found, why }] : []
  })
  const others = teams
    .filter((t) => t.slug !== team && !planned.some((p) => p.slug === t.slug))
    .toSorted((a, b) => near(b) - near(a) || times(b) - times(a))
    .map((t) => ({ ...t, why: times(t) ? `Met in ${unitCount(times(t))}` : t.group }))
  return [...planned, ...others].map(({ slug, name, tag, why }) => ({ slug, name, tag, why }))
}
