import { TOP_LEAGUES } from './team-region'

export type TeamOption = {
  slug: string
  name: string
  tag: string
  sub: string
  group: string
  games: number
  series: number
  country?: string | null
  region?: string | null
  tags?: string[]
  off?: string
  met?: string
}

export const CLOUD9 = 'cloud9'

export const cloud9First = <T extends { slug: string }>(teams: T[]): T[] => [
  ...teams.filter((t) => t.slug === CLOUD9),
  ...teams.filter((t) => t.slug !== CLOUD9),
]

const top = (group: string) => Number((TOP_LEAGUES as readonly string[]).includes(group))

/** The teams of the top leagues, then all others; more games first. */
export const topFirst = <T extends Pick<TeamOption, 'group' | 'games' | 'name'>>(teams: T[]): T[] =>
  [...teams].sort(
    (a, b) => top(b.group) - top(a.group) || b.games - a.games || a.name.localeCompare(b.name),
  )
