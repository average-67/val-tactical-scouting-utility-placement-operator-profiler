import { once } from '@/lib/query/query'
import { usePlayerPlaces } from '@/api/generated'
import { playerCountry } from '@/lib/game/flags'
import { ok } from '@/lib/query/api'

export const usePlaces = () => ok(usePlayerPlaces(once).data)

export const useCountry = (handle?: string | null) => playerCountry(usePlaces()?.players, handle)
