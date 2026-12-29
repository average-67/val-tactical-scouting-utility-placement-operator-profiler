import type { Player } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { BarList } from '@/components/shared/bars'
import { RoleIcon } from '@/components/shared/icons'
import { PlayerName } from '@/components/shared/names'
import { useArrival } from '@/hooks/use-arrival'
import { useLinks } from '@/hooks/use-links'
import { Legend } from '@/components/shared/legend'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { Card } from '@/components/ui/card'
import { portrait } from '@/lib/game/val-assets'
import { isSmall } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const SHOWN = 5

type AgentPoolsProps = { players: Player[]; asked?: string }

/** Who plays which agent: all that the line-ups of a team with results only can say. */
export function AgentPools({ players, asked }: AgentPoolsProps) {
  return (
    <ul
      aria-label="Agents of each player"
      className="mt-(--g) grid gap-(--g) @md:grid-cols-2 @[54rem]:grid-cols-3"
    >
      {players.map((p) => (
        <li key={p.name}>
          <Pool p={p} chosen={p.name === asked} />
        </li>
      ))}
    </ul>
  )
}

type PoolProps = { p: Player; chosen: boolean }

function Pool({ p, chosen }: PoolProps) {
  const main = p.agents[0]?.agent
  const links = useLinks()
  const at = useArrival<HTMLDivElement>(chosen)
  return (
    <Card
      ref={at}
      aria-current={chosen || undefined}
      className={cn('relative h-full scroll-mt-36 overflow-hidden p-(--g)', chosen && 'chosen')}
    >
      {main && (
        <img
          src={portrait(main)}
          alt=""
          className="absolute top-3 right-2 h-32 w-24 object-cover [mask-image:linear-gradient(black_55%,transparent)]"
        />
      )}
      <h2 className="relative flex items-center gap-1.5 text-section font-semibold">
        <PlayerFlag handle={p.name} />
        <PlayerName name={p.name} />
      </h2>
      <p className="relative mt-0.5 flex items-center gap-1.5 text-caption text-muted-foreground">
        {main && <RoleIcon agent={main} size={14} />}
        {p.played.count}/{p.played.total} maps
      </p>
      <div className="relative mt-4 pr-24">
        {p.agents.some((a) => isSmall(a.games)) && <Legend items={[]} few="maps" />}
        <BarList
          stacked
          unit="maps"
          items={p.agents.slice(0, SHOWN).map((a) => ({
            key: a.agent,
            label: capitalise(a.agent),
            icon: <AgentIcon name={a.agent} size={28} />,
            share: a.games,
            link: links.agent(a.agent),
            text: <Share share={a.games} unit="maps" percent compact />,
          }))}
        />
      </div>
    </Card>
  )
}
