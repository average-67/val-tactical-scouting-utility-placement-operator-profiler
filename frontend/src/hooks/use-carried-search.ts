import { useMatches } from '@tanstack/react-router'
import { useCarry } from '@/lib/nav/carry'
import { usePageSearch } from './use-teams'

/** What goes along to another page: only the next opponent, the page's own or the one chosen before. Filters stay where they are set. */
export function useCarriedSearch(team?: string, shown = false) {
  const { vs } = usePageSearch()
  const kept = useCarry((s) => s.vs)
  // the leaf route's own search lists every key it takes, set or not
  const takes = useMatches({ select: (m) => 'vs' in (m.at(-1)?.search ?? {}) })
  const opponent = shown && takes ? vs : (vs ?? kept)
  return { vs: opponent === team ? undefined : opponent }
}
