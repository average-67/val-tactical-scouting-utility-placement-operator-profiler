import { useTeams } from '@/api/generated'
import { countryName } from '@/lib/game/flags'
import { ok } from '@/lib/query/api'

export type TeamInfo = {
  country?: string
  region?: string
  colour?: string
  ink?: string
}

// flags for teams that have a region but no country
const REGION_FLAGS: Record<string, string> = {
  'Asia-Pacific': 'regions/asia-pacific.png',
  Brazil: 'br.svg',
  China: 'cn.svg',
  Europe: 'regions/europe.png',
  Japan: 'jp.svg',
  Korea: 'kr.svg',
  'Latin America': 'regions/latin-america.png',
  'North America': 'regions/north-america.png',
  Oceania: 'regions/oceania.png',
  'Southeast Asia': 'regions/southeast-asia.png',
}

export function useTeamInfo(slug: string): TeamInfo {
  const t = ok(useTeams().data)?.find((x) => x.slug === slug)
  if (!t) return {}
  return {
    country: t.country ?? undefined,
    region: t.region ?? undefined,
    colour: t.colour ?? undefined,
    ink: t.ink ?? undefined,
  }
}

export function teamPlace({ country, region }: TeamInfo) {
  if (country) return { flag: `/flags/${country}.svg`, label: countryName(country) }
  const flag = region && REGION_FLAGS[region]
  return region ? { flag: flag && `/flags/${flag}`, label: region } : undefined
}
