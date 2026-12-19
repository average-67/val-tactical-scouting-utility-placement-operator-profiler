import { useNavigate } from '@tanstack/react-router'
import { parseSide } from '@/lib/nav/page-search'

export function useSideSearch() {
  const navigate = useNavigate()
  return (side: string) => navigate({ to: '.', search: (x) => ({ ...x, side: parseSide(side) }) })
}
