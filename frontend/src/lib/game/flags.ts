import type { PlayerPlacesOutPlayers } from '@/api/generated'

const FLAGS = 'https://assets-web.up.railway.app/flags'

export const flagOf = (place: string) => `${FLAGS}/${place}.avif`

export const HIDDEN_COUNTRIES: string[] = ['ru', 'by']

const names = new Intl.DisplayNames('en', { type: 'region' })

export function playerCountry(
  places: PlayerPlacesOutPlayers | undefined,
  handle?: string | null,
): string | undefined {
  const code = handle ? places?.[handle.trim().toLowerCase()]?.country?.toLowerCase() : undefined
  return code && !HIDDEN_COUNTRIES.includes(code) ? code : undefined
}

export function countryName(code: string): string {
  return names.of(code.toUpperCase()) ?? code.toUpperCase()
}
