import { useQuery } from '@tanstack/react-query'
import { loadFloor } from '@/lib/map/walls'

// A map's walls, read once from its minimap image.
export const useFloor = (map: string) =>
  useQuery({ queryKey: ['floor', map], queryFn: () => loadFloor(map), staleTime: Infinity }).data
