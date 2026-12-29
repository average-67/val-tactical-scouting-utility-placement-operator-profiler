import type { Player } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { PickTiles } from '@/components/shared/pick-tiles'
import { Verdict } from '@/components/shared/layout'
import { EmptyState } from '@/components/shared/section'
import { Share } from '@/components/shared/share'
import { useTeamList } from '@/hooks/use-teams'
import { GREY_UNDER, percentOf } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'
import { detailMaps, kd, kdText, perMap } from './fights-data'
import type { Fought } from './fights-data'

type FaceRowProps = { players: Fought[]; open: string; onOpen: (name: string) => void }

export const FaceRow = ({ players, open, onOpen }: FaceRowProps) => (
  <PickTiles
    beside
    label="Players"
    value={open}
    onPick={onOpen}
    tiles={players.map((p) => ({
      key: p.name,
      name: p.name,
      image: p.agents[0] && <AgentIcon name={p.agents[0].agent} size={72} />,
      note: `K/D ${kdText(p.fights)}`,
    }))}
  />
)

const most = (players: Fought[], score: (p: Fought) => number) =>
  [...players].sort((a, b) => score(b) - score(a))[0]

export function PlayersVerdict({ players }: { players: Fought[] }) {
  const sampled = players.filter((p) => detailMaps(p) >= GREY_UNDER)
  const star = most(sampled, (p) => kd(p.fights))
  const entry = most(sampled, (p) => percentOf(p.fights.first_kills))
  return (
    <Verdict
      line={
        star &&
        entry && {
          lead:
            star === entry
              ? `${star.name} opens the rounds and leads the team.`
              : `${entry.name} opens the rounds, ${star.name} leads the team.`,
          rest: (
            <>
              First kill in <Share share={entry.fights.first_kills} unit="rounds" percent />
              {star !== entry && ` for ${entry.name}`}; {star.name} gets{' '}
              {perMap(star.fights, detailMaps(star))[0]} kills and{' '}
              {perMap(star.fights, detailMaps(star))[1]} deaths a map ({detailMaps(star)} maps).
            </>
          ),
        }
      }
      empty={
        players.length > 0
          ? `No player has ${GREY_UNDER} maps or more here: too few to say who leads.`
          : 'No round detail for these players in this window.'
      }
    />
  )
}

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
