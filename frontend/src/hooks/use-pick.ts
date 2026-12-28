import { useNavigate } from '@tanstack/react-router'
import { usePageSearch } from '@/hooks/use-teams'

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
  return (map?: string) => void navigate({ to: '.', search: (s) => ({ ...s, map }) })
}
