import type { Player } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { RoleIcon } from '@/components/shared/icons'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { Card } from '@/components/ui/card'
import { portrait } from '@/lib/game/val-assets'
import { percentOf } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'

const SHOWN = 5

/** Who plays which agent: all that the line-ups of a team with results only can say. */
export function AgentPools({ players }: { players: Player[] }) {
  return (
    <ul
      aria-label="Agents of each player"
      className="mt-(--g) grid gap-(--g) sm:grid-cols-2 xl:grid-cols-3"
    >
      {players.map((p) => (
        <li key={p.name}>
          <Pool p={p} />
        </li>
      ))}
    </ul>
  )
}

function Pool({ p }: { p: Player }) {
  const main = p.agents[0]?.agent
  return (
    <Card className="relative h-full overflow-hidden p-(--g)">
      {main && (
        <img
          src={portrait(main)}
          alt=""
          className="absolute top-3 right-2 h-32 w-24 object-cover [mask-image:linear-gradient(black_55%,transparent)]"
        />
      )}
      <h2 className="relative flex items-center gap-1.5 text-section font-semibold">
        <PlayerFlag handle={p.name} />
        {p.name}
      </h2>
      <p className="relative mt-0.5 flex items-center gap-1.5 text-caption text-muted-foreground">
        {main && <RoleIcon agent={main} size={14} />}
        <Share share={p.played} unit="maps" compact /> maps
      </p>
      <ul className="relative mt-4 space-y-2 pr-24">
        {p.agents.slice(0, SHOWN).map((a) => (
          <li key={a.agent} className="flex items-center gap-3">
            <AgentIcon name={a.agent} size={28} />
            <span className="sr-only">{capitalise(a.agent)}</span>
            <span className="min-w-0 flex-1">
              <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-track">
                <span
                  className="bar-fill block h-full bg-bar"
                  style={{ width: `${percentOf(a.games)}%` }}
                />
              </span>
              <span className="mt-0.5 block text-caption">
                <Share share={a.games} unit="maps" compact />
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
