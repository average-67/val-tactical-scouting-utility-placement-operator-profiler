import { AgentIcon } from '@/components/shared/agent-icon'
import { PickTiles } from '@/components/shared/pick-tiles'
import { Verdict } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { GREY_UNDER, percentOf } from '@/lib/stats/shapes'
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
