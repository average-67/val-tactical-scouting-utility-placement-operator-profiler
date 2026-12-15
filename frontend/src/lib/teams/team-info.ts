import { countryName } from '@/lib/game/flags'
import data from './team-info.json'

export type TeamInfo = { country?: string; region?: string; colour?: string; ink?: string }

const TEAMS: Record<string, TeamInfo> = data.teams

export const teamInfo = (slug: string): TeamInfo => TEAMS[slug] ?? {}

export function teamPlace(slug: string): { flag?: string; label: string } | undefined {
  const { country, region } = teamInfo(slug)
  if (country) return { flag: country, label: countryName(country) }
  return region ? { label: region } : undefined
}
