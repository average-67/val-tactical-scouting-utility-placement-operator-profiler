import { AgentIcon } from '@/components/shared/agent-icon'
import { PickTiles } from '@/components/shared/pick-tiles'
import { Verdict } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { percentOf } from '@/lib/stats/shapes'
import { kd, kdText } from './fights-data'
import type { Fought } from './fights-data'

type FaceRowProps = { players: Fought[]; open: string; onOpen: (name: string) => void }

// The team as a row of faces: click one to open that player below.
export const FaceRow = ({ players, open, onOpen }: FaceRowProps) => (
  <PickTiles
    label="Players"
    value={open}
    onPick={onOpen}
    tiles={players.map((p) => ({
      key: p.name,
      name: p.name,
      image: p.agents[0] && <AgentIcon name={p.agents[0].agent} size={36} />,
      note: `${kdText(p.fights)} kills per death`,
    }))}
  />
)

const most = (players: Fought[], score: (p: Fought) => number) =>
  [...players].sort((a, b) => score(b) - score(a))[0]

export function PlayersVerdict({ players }: { players: Fought[] }) {
  const star = most(players, (p) => kd(p.fights))
  const entry = most(players, (p) => percentOf(p.fights.first_kills))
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
              {star !== entry && ` for ${entry.name}`}; {star.fights.kills} kills to{' '}
              {star.fights.deaths} deaths ({kdText(star.fights)})
              {star !== entry && ` for ${star.name}`}.
            </>
          ),
        }
      }
      empty="No round detail for these players in this window."
    />
  )
}
