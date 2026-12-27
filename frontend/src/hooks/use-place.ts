import { once } from '@/lib/query/query'
import { usePlayerPlaces } from '@/api/generated'
import { playerCountry } from '@/lib/game/flags'
import { ok } from '@/lib/query/api'

export const usePlaces = () => ok(usePlayerPlaces(once).data)

export function usePlace(handle?: string | null) {
  const places = usePlaces()?.players
  const region = handle ? places?.[handle.trim().toLowerCase()]?.region : undefined
  return { country: playerCountry(places, handle), region: region ?? undefined }
}
