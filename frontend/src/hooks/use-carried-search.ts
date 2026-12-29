import { useMatches } from '@tanstack/react-router'
import { useCarry } from '@/lib/nav/carry'
import { usePageSearch } from './use-teams'

export function useCarriedSearch(team?: string, shown = false) {
  const search = usePageSearch()
  const { map, vs } = useCarry()
  // the leaf route's own search lists every key it takes, set or not
  const takes = useMatches({ select: (m) => Object.keys(m.at(-1)?.search ?? {}) })
  const own = (key: 'map' | 'vs') => shown && takes.includes(key)
  const opponent = own('vs') ? search.vs : (search.vs ?? vs)
  return {
    map: own('map') ? search.map : (search.map ?? map),
    vs: opponent === team ? undefined : opponent,
  }
}
