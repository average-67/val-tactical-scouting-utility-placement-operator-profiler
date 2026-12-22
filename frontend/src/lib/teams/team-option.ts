export type TeamOption = {
  slug: string
  name: string
  tag: string
  sub: string
  group: string
  country?: string | null
  region?: string | null
  tags?: string[]
  off?: string
}

export const CLOUD9 = 'cloud9'

export const cloud9First = <T extends { slug: string }>(teams: T[]): T[] => [
  ...teams.filter((t) => t.slug === CLOUD9),
  ...teams.filter((t) => t.slug !== CLOUD9),
]
