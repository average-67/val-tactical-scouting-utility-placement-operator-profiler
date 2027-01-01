import { useEffect } from 'react'
import { carryOpponent } from '@/lib/nav/carry'
import { usePageSearch, useTeamOption } from '@/hooks/data/use-teams'

export function useCarryOpponent() {
  const vs = useTeamOption(usePageSearch().vs)?.slug
  useEffect(() => {
    if (vs) carryOpponent(vs)
  }, [vs])
}
