import { EmptyState } from '@/components/shared/section'
import { useLineup } from '@/hooks/use-lineup'
import { usePick } from '@/hooks/use-pick'
import { useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { capitalise } from '@/lib/text/format'

type NotHeldProps = { player?: string; agent?: string; gun: string }

export function NotHeld({ player, agent, gun }: NotHeldProps) {
  const team = useRouteTeam() ?? ''
  const { name } = useTeamList()
  const { lineup } = useLineup()
  const { setPick: setPlayer } = usePick('player')
  const { setPick: setAgent } = usePick('agent')
  if (player)
    return (
      <EmptyState
        what={
          lineup.length > 0 && !lineup.some((p) => p.name === player)
            ? `${player} is not in this lineup`
            : `${player} did not hold the ${gun}`
        }
        why={`No round of ${name(team)} with these filters has the ${gun} on ${player}.`}
        remove={[{ label: `Remove Player: ${player}`, run: () => void setPlayer() }]}
      />
    )
  const played = capitalise(agent ?? '')
  return (
    <EmptyState
      what={`Nobody held the ${gun} as ${played}`}
      why={`No round of ${name(team)} with these filters has the ${gun} on ${played}.`}
      remove={[{ label: `Remove Agent: ${played}`, run: () => void setAgent() }]}
    />
  )
}
