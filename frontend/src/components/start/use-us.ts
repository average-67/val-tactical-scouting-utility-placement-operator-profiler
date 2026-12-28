import { useCarriedSearch } from '@/components/app/sidebar-context'
import { useTeamList } from '@/hooks/use-teams'
import { APP } from '@/lib/game/app'
import { useMyTeam } from '@/lib/nav/carry'
import { CLOUD9 } from '@/lib/teams/team-option'

/** The team we prepare: the one chosen, else Cloud9; for Cloud9 itself, the opponent it met most. */
export function useUs(them: string) {
  const { vs } = useCarriedSearch(them)
  const mine = useMyTeam()
  const { list } = useTeamList()
  return [vs, mine, CLOUD9, APP.rival].find((s) => s !== them && list.some((t) => t.slug === s))
}
