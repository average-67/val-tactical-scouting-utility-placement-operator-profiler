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

export type Place = { country?: string | null; region?: string | null }

const REGION_FLAG: Record<string, string> = {
  Brazil: 'br.svg',
  China: 'cn.svg',
  Japan: 'jp.svg',
  Korea: 'kr.svg',
  Europe: 'regions/europe.png',
  'Latin America': 'regions/latin-america.png',
  'North America': 'regions/north-america.png',
  Oceania: 'regions/oceania.png',
  'Southeast Asia': 'regions/southeast-asia.png',
  'Asia-Pacific': 'regions/asia-pacific.png',
}

export function teamPlace({
  country,
  region,
}: Place): { flag?: string; label: string } | undefined {
  if (country) return { flag: `/flags/${country}.svg`, label: countryName(country) }
  if (!region) return undefined
  const flag = REGION_FLAG[region]
  return { flag: flag && `/flags/${flag}`, label: region }
}
