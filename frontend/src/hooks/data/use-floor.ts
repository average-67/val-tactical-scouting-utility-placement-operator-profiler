import { useQuery } from '@tanstack/react-query'
import { loadFloor } from '@/lib/map/walls'

export const useFloor = (map: string) =>
  useQuery({
    queryKey: ['floor', map],
    queryFn: () => loadFloor(map),
    staleTime: Infinity,
    enabled: !!map,
  }).data
