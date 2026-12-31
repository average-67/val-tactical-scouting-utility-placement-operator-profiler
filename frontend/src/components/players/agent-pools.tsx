import { BuyKind, type Player } from '@/api/generated'
import { playerGuns } from '@/components/operator/guns/guns-data'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { BarList } from '@/components/shared/charts/bars'
import { PlayerName } from '@/components/shared/layout/names'
import { useArrival } from '@/hooks/screen/use-arrival'
import { useLinks } from '@/hooks/address/use-links'
import { Legend } from '@/components/shared/charts/legend'
import { PlayerFlag } from '@/components/shared/pictures/player-flag'
import { Share, ShareIcon } from '@/components/shared/charts/share'
import { Gun } from '@/components/shared/pictures/icons'
import { Card } from '@/components/ui/card'
import { tipOn } from '@/lib/app/tips/tips'
import { shareCard } from '@/lib/stats/tip-cards'
import { portrait } from '@/lib/game/val-assets'
import { isSmall } from '@/lib/stats/shapes'
import { unitCount } from '@/lib/text/units'
import { perMap, totalsCard } from '@/components/players/fights/fights-data'
import { capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const SHOWN = 5
const GUNS = 3

type AgentPoolsProps = { players: Player[]; asked?: string }

export function AgentPools({ players, asked }: AgentPoolsProps) {
  return (
    <div className="@container mt-(--g)">
      <ul
        aria-label="Agents of each player"
        className="grid gap-(--g) @md:grid-cols-2 @[54rem]:grid-cols-3"
      >
        {players.map((p) => (
          <li key={p.name}>
            <Pool p={p} chosen={p.name === asked} />
          </li>
        ))}
      </ul>
    </div>
  )
}

type PoolProps = { p: Player; chosen: boolean }

function Pool({ p, chosen }: PoolProps) {
  const main = p.agents[0]?.agent
  const links = useLinks()
  const guns = playerGuns(p, BuyKind.full).slice(0, GUNS)
  const at = useArrival<HTMLDivElement>(chosen)
  return (
    <Card
      ref={at}
      aria-current={chosen || undefined}
      className={cn('tile h-full scroll-mt-36 overflow-hidden p-(--g)', chosen && 'chosen')}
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
      <p className="relative mt-0.5 text-caption text-muted-foreground">
        <ShareIcon share={p.played} />
      </p>
      {p.totals.maps > 0 && (
        <p className="relative mt-2 pr-24 tabular-nums" {...tipOn(totalsCard(p))} tabIndex={0}>
          <span className="font-semibold">{perMap(p.totals, p.totals.maps).join(' / ')}</span>{' '}
          <span className="xn">K / D / A a map, {unitCount(p.totals.maps, 'maps')}</span>
        </p>
      )}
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
      {guns.length > 0 && (
        <ul
          aria-label={`Guns of ${p.name}`}
          className="relative mt-4 flex flex-wrap gap-x-4 gap-y-2"
        >
          {guns.map((g) => (
            <li
              key={g.weapon}
              tabIndex={0}
              {...tipOn(shareCard(capitalise(g.weapon), g.share, { sub: 'Kills', unit: 'kills' }))}
              className="grid justify-items-center gap-1"
            >
              <Gun weapon={g.weapon} width={64} />
              <Share share={g.share} unit="kills" percent compact />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
