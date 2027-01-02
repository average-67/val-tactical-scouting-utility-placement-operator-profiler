import { useCarriedSearch } from '@/hooks/address/use-carried-search'
import { useTeamList } from '@/hooks/data/use-teams'
import { useMyTeam } from '@/lib/nav/carry'

export function useUs(them: string) {
  const vs = useCarriedSearch(them).vs
  const mine = useMyTeam()
  const { list } = useTeamList()
  return [vs, mine].find((s) => s !== them && list.some((t) => t.slug === s))
}
