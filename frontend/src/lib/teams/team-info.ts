import { countryName, flagOf } from '@/lib/game/flags'

export type Place = { country?: string | null; region?: string | null }

const REGION_FLAG: Record<string, string> = {
  Brazil: 'br',
  China: 'cn',
  Japan: 'jp',
  Korea: 'kr',
  Europe: 'regions/europe',
  'Latin America': 'regions/latin-america',
  'North America': 'regions/north-america',
  Oceania: 'regions/oceania',
  'Southeast Asia': 'regions/southeast-asia',
  'Asia-Pacific': 'regions/asia-pacific',
}

export function teamPlace({
  country,
  region,
}: Place): { flag?: string; label: string } | undefined {
  if (country) return { flag: flagOf(country), label: countryName(country) }
  if (!region) return undefined
  const flag = REGION_FLAG[region]
  return { flag: flag && flagOf(flag), label: region }
}
