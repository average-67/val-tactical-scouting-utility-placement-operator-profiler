import { useNavigate } from '@tanstack/react-router'
import { usePageSearch } from '@/hooks/use-teams'
import { carry } from '@/lib/nav/carry'

type PickKey = 'agent' | 'ability'

export function usePick(key: PickKey = 'agent') {
  const navigate = useNavigate()
  const search = usePageSearch()
  const pick = search[key]
  const setPick = (v?: string) =>
    navigate({ to: '.', search: { ...search, [key]: v || undefined }, replace: true })
  return { pick, setPick, toggle: (v: string) => setPick(pick === v ? undefined : v) }
}

export function usePickMap() {
  const navigate = useNavigate()
  return (map?: string) => {
    carry('map', map)
    void navigate({ to: '.', search: (s) => ({ ...s, map, all: undefined }) })
  }
}
