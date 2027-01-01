import type { Player } from '@/api/generated'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { PickTiles } from '@/components/shared/cards/pick-tiles'
import { EmptyState } from '@/components/shared/layout/section'
import { useTeamList } from '@/hooks/data/use-teams'
import { capitalise } from '@/lib/text/format'
import { kdText } from '@/components/players/fights/fights-data'

type FaceRowProps = { players: Player[]; open: string; onOpen: (name: string) => void }

export const FaceRow = ({ players, open, onOpen }: FaceRowProps) => (
  <PickTiles
    beside
    label="Players"
    value={open}
    onPick={onOpen}
    tiles={players.map((p) => ({
      key: p.name,
      name: p.name,
      image: p.agents[0] && <AgentIcon name={p.agents[0].agent} player={p.name} size={72} />,
      note: `K/D ${kdText(p.totals)}`,
    }))}
  />
)

type NotListedProps = {
  team: string
  lineup: Player[]
  listed: Player[]
  asked?: string
  agents: string[]
  onAnyAgent: () => void
}

export function NotListed({ team, lineup, listed, asked, agents, onAnyAgent }: NotListedProps) {
  const { name } = useTeamList()
  if (asked && !lineup.some((p) => p.name === asked))
    return (
      <EmptyState
        what={`${asked} is not in this lineup`}
        why={`This page shows the players with the most maps for ${name(team)} with these filters.`}
      />
    )
  if (!agents.length || listed.some((p) => !asked || p.name === asked)) return null
  const names = agents.map(capitalise)
  return (
    <EmptyState
      what={`${asked ? `${asked} did not play` : 'Nobody here played'} ${names.join(' or ')}`}
      why={`No map on ${names.join(' or ')} for ${asked ?? 'this lineup'} with these filters.`}
      remove={[{ label: `Remove Agent: ${names.join(', ')}`, run: onAnyAgent }]}
    />
  )
}
