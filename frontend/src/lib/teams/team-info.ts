import { countryName } from '@/lib/game/flags'
import data from './team-info.json'

export type TeamInfo = {
  country?: string
  region?: string
  flag?: string
  colour?: string
  ink?: string
}

const TEAMS: Record<string, TeamInfo> = data.teams

export const teamInfo = (slug: string): TeamInfo => TEAMS[slug] ?? {}

export function teamPlace(slug: string): { flag?: string; label: string } | undefined {
  const { country, region, flag } = teamInfo(slug)
  if (country) return { flag: `/flags/${country}.svg`, label: countryName(country) }
  return region ? { flag: flag && `/flags/${flag}`, label: region } : undefined
}
