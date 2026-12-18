import { teamInfo } from './team-info'

export const REGIONS = ['Americas', 'EMEA', 'Pacific', 'China'] as const
export type Region = (typeof REGIONS)[number]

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

export function regionOf(league: string, slug: string): Region | undefined {
  if (/Americas|NA$|BR$|LATAM/.test(league)) return 'Americas'
  if (/EMEA/.test(league)) return 'EMEA'
  if (/Pacific|JPN|SEA|KR|Oceania/.test(league)) return 'Pacific'
  if (/China|CN$/.test(league)) return 'China'
  const { country, region } = teamInfo(slug)
  const place = country ?? region
  if (!place) return undefined
  if (place === 'cn' || place === 'China') return 'China'
  if (AMERICAS.has(place)) return 'Americas'
  if (PACIFIC.has(place)) return 'Pacific'
  return 'EMEA'
}
