import { useMatches } from '@tanstack/react-router'
import { useCarry } from '@/lib/nav/carry'
import { usePageSearch } from '@/hooks/data/use-teams'

export function useCarriedSearch(team?: string, shown = false) {
  const { vs } = usePageSearch()
  const kept = useCarry((s) => s.vs)
  const takes = useMatches({ select: (m) => 'vs' in (m.at(-1)?.search ?? {}) })
  const opponent = shown && takes ? vs : (vs ?? kept)
  return { vs: opponent === team ? undefined : opponent }
}
