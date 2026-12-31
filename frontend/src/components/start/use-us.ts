import { useCarriedSearch } from '@/hooks/address/use-carried-search'
import { useTeamList } from '@/hooks/data/use-teams'
import { APP } from '@/lib/game/app'
import { useMyTeam } from '@/lib/nav/carry'
import { CLOUD9 } from '@/lib/teams/team-option'

export function useUs(them: string) {
  const vs = useCarriedSearch(them).vs
  const mine = useMyTeam()
  const { list } = useTeamList()
  return [vs, mine, CLOUD9, APP.rival].find((s) => s !== them && list.some((t) => t.slug === s))
}
