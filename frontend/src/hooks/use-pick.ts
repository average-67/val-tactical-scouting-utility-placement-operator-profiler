import { useNavigate } from '@tanstack/react-router'
import { usePageSearch } from '@/hooks/use-teams'

type PickKey = 'pick' | 'agent' | 'ability'

// One picked thing in the URL. Pages whose filter row lists `agent` pass 'agent' so there is one control.
export function usePick(key: PickKey = 'pick') {
  const navigate = useNavigate()
  const search = usePageSearch()
  const pick = search[key]
  const setPick = (v?: string) =>
    navigate({ to: '.', search: { ...search, [key]: v || undefined }, replace: true })
  return { pick, setPick, toggle: (v: string) => setPick(pick === v ? undefined : v) }
}
