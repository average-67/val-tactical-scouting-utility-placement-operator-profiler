import { AgentIcon } from '@/components/shared/agent-icon'
import { PickTiles } from '@/components/shared/pick-tiles'
import { kdText } from './fights-data'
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
