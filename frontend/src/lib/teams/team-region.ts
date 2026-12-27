import type { Place } from './team-info'

export const REGIONS = ['Americas', 'EMEA', 'Pacific', 'China'] as const
export type Region = (typeof REGIONS)[number]

export const TOP_LEAGUES = ['VCT Americas', 'VCT EMEA', 'VCT Pacific', 'VCT CN'] as const

const AMERICAS = new Set([
  'North America',
  'Brazil',
  'Latin America',
  'us',
  'ca',
  'mx',
  'br',
  'ar',
  'cl',
  'co',
  'pe',
  'uy',
  'py',
  'bo',
  'ec',
  've',
  'pr',
  'cr',
  'pa',
  'gt',
  'do',
  'sv',
  'hn',
  'ni',
  'cu',
])
const PACIFIC = new Set([
  'Japan',
  'Korea',
  'Southeast Asia',
  'Oceania',
  'Asia-Pacific',
  'South Asia',
  'jp',
  'kr',
  'sg',
  'id',
  'ph',
  'th',
  'vn',
  'my',
  'au',
  'nz',
  'in',
  'tw',
  'hk',
  'mo',
  'mn',
  'kh',
  'mm',
  'bd',
  'pk',
  'lk',
  'np',
])

export function regionOf(league: string, { country, region }: Place): Region | undefined {
  if (/Americas|\bNA$|\bBR$|LATAM|Latin America/.test(league)) return 'Americas'
  if (/EMEA|MENA|Europe|North\/\/East|DACH|France|Spain|Türkiye/.test(league)) return 'EMEA'
  if (/Pacific|JPN|Japan|SEA|KR|Korea|Oceania|South Asia/.test(league)) return 'Pacific'
  if (/China|CN$/.test(league)) return 'China'
  const place = region ?? country
  if (!place) return undefined
  if (place === 'cn' || place === 'China') return 'China'
  if (AMERICAS.has(place)) return 'Americas'
  if (PACIFIC.has(place)) return 'Pacific'
  return 'EMEA'
}
