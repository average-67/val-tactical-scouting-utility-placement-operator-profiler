import { usePlayerPlaces } from '@/api/generated'
import { HIDDEN_COUNTRIES, playerCountry } from '@/lib/game/flags'
import { ok } from '@/lib/query/api'

// A player's country (flag) and region from /api/players, the bundled list when it has not loaded.
export function usePlace(handle?: string | null) {
  const places = ok(usePlayerPlaces({ query: { staleTime: Infinity } }).data)?.players
  const p = handle ? places?.[handle.trim().toLowerCase()] : undefined
  const country = p?.country && !HIDDEN_COUNTRIES.includes(p.country) ? p.country : undefined
  return { country: country ?? playerCountry(handle), region: p?.region ?? undefined }
}
