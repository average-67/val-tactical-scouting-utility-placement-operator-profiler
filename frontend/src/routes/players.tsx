import { PlayerFlag } from '@/components/scout/player-flag'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { usePlayers } from '@/api/generated'
import type { Rate, PlayersOut } from '@/api/generated'
import { AgentIcon } from '@/components/scout/agent-icon'
import { BarList, Block, Grid2, KpiStrip, RoleGlyph, RoleIcon, sumRate, useTop, Verdict } from '@/components/scout/dash'
import type { Line } from '@/components/scout/dash'
import { RateText } from '@/components/scout/rate'
import { PageHead, scopeOf, Status } from '@/components/scout/shell'
import { HeatCell, HeatCellLegend, Kpi } from '@/components/scout/viz'
import { csv } from '@/lib/format'
import { percent, solid } from '@/lib/rate'
import { ROLE_NAME, roleOf } from '@/lib/val-assets'
import type { Role } from '@/lib/val-assets'

export const Route = createFileRoute('/players')({ component: Players })

const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())
const pick = 'cursor-pointer rounded-sm text-left hover:text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-ring'

/** Adds a value to a comma list in the URL, or takes it out when it is there. */
const toggle = (list: string | undefined, v: string) => {
  const now = csv(list)
  const next = now.includes(v) ? now.filter((x) => x !== v) : [...now, v]
  return next.join(',') || undefined
}

function Players() {
  const { team, window, map, player: playerParam, agent: agentParam } = Route.useSearch()
  const [player, agent] = [csv(playerParam), csv(agentParam)]
  const q = usePlayers(team, { window, map })
  const raw = q.data?.status === 200 ? q.data.data : undefined
  // Player and agent filters narrow the rows already loaded; the API has no parameter for them.
  const norm = (a: string) => a.toLowerCase().replace(/[^a-z]/g, '')
  const p = raw && { ...raw, players: raw.players.filter((pl) => !player.length || player.includes(pl.name)).map((pl) => ({ ...pl, agents: pl.agents.filter((a) => !agent.length || agent.some((x) => norm(a.agent) === norm(x))) })) }
  return (
    <>
      <PageHead art={false} scope={scopeOf(q.data)} filters={['map', 'player', 'agent']} />
      <Status pending={q.isPending} res={q.data} />
      {p && <Body p={p} />}
    </>
  )
}

function Body({ p }: { p: PlayersOut }) {
  const navigate = useNavigate()
  const by = (key: 'player' | 'agent', v: string) => navigate({ to: '.', search: (x) => ({ ...x, [key]: toggle(x[key], v) }) })
  const leans = p.players
    .flatMap((pl) => {
      const top = pl.agents[0]
      return top && solid(top.maps) && percent(top.maps) >= 50 ? [{ pl, top }] : []
    })
    .sort((a, b) => percent(b.top.maps) - percent(a.top.maps))
  const lines: Line[] = leans.slice(0, 3).map(({ pl, top }) => ({
    lead: `${pl.name} mostly plays ${title(top.agent)}.`,
    rest: (
      <>
        <RateText rate={top.maps} /> of their maps.
      </>
    ),
  }))
  // Columns: the agents played by anyone, most maps first.
  const total = new Map<string, number>()
  p.players.forEach((pl) => pl.agents.forEach((a) => total.set(a.agent, (total.get(a.agent) ?? 0) + a.maps.x)))
  const cols = [...total.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a).slice(0, 10)
  const rate = (pl: PlayersOut['players'][number], agent: string): Rate | undefined => pl.agents.find((a) => a.agent === agent)?.maps
  // Role share: player-maps on agents of the role, out of every player-map.
  const roles = (['duelist', 'initiator', 'controller', 'sentinel'] as Role[]).map((r) => ({
    role: r,
    rate: sumRate(
      p.players.map((pl) => ({ ...sumRate(pl.agents.filter((a) => roleOf(a.agent) === r).map((a) => a.maps), 'maps'), n: pl.maps.n })),
      'maps',
    ),
  }))
  const kpis = [...p.players]
    .flatMap((pl) => (pl.agents[0] ? [{ pl, top: pl.agents[0] }] : []))
    .sort((a, b) => percent(b.top.maps) - percent(a.top.maps))
    .slice(0, 4)
  const rows = useTop(p.players, 10)
  const lead = leans[0]?.top.agent
  return (
    <>
      <Verdict
        lines={lines}
        empty="No player takes one agent in half of their maps: the pools are spread out."
        image={lead && <AgentIcon name={lead} size={150} className="rounded-none bg-transparent" />}
      />
      <KpiStrip>
        {kpis.map(({ pl, top }) => (
          <Kpi key={pl.name} label={`${pl.name} on ${title(top.agent)}`} rate={top.maps} />
        ))}
      </KpiStrip>
      <Grid2>
        <Block title="Which agents does each player use?" sub="Share of the player's maps on each agent; hatched: fewer than 8 maps">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] border-separate border-spacing-0">
              <thead>
                <tr>
                  <th />
                  {cols.map((a) => (
                    <th key={a} className="px-0.5 pb-1 font-normal">
                      <span className="flex flex-col items-center gap-0.5 text-caption text-muted-foreground">
                        <AgentIcon name={a} size={28} />
                        {title(a)}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {p.players.map((pl) => (
                  <tr key={pl.name}>
                    <td className="pr-2 font-medium"><PlayerFlag handle={pl.name} />{pl.name}</td>
                    {cols.map((a) => {
                      const r = rate(pl, a)
                      return r ? <HeatCell key={a} rate={r} /> : <td key={a} className="p-0.5"><div className="h-10" /></td>
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <HeatCellLegend />
        </Block>
        <Block title="Which roles do they play?" sub="Player-maps on agents of each role, out of all player-maps in the window">
          <BarList items={roles.map(({ role, rate }) => ({ key: role, label: ROLE_NAME[role], icon: <RoleGlyph role={role} size={20} />, rate }))} />
        </Block>
      </Grid2>
      <section className="mt-4 overflow-x-auto rounded-lg border border-border bg-card shadow-1 p-5">
        <h2 className="text-section font-semibold">Players and agent pools</h2>
        <table className="mt-3 w-full min-w-[520px] border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Player</th>
              <th className="py-1.5 text-right font-medium">Maps</th>
              <th className="py-1.5 pl-6 font-medium">Agents, most played first</th>
            </tr>
          </thead>
          <tbody>
            {rows.rows.map((pl) => (
              <tr key={pl.name} className="row-live border-b border-border align-top">
                <td className="py-2 font-medium">
                  <button type="button" aria-label={`Filter by ${pl.name}`} onClick={() => by('player', pl.name)} className={pick}>
                    <PlayerFlag handle={pl.name} />
                    {pl.name}
                  </button>
                </td>
                <td className="py-2 text-right"><RateText rate={pl.maps} compact /><span className="xn"> maps</span></td>
                <td className="py-2 pl-6">
                  <ul className="space-y-1.5">
                    {pl.agents.map((a) => (
                      <li key={a.agent} className="flex items-center gap-2.5">
                        <button type="button" aria-label={`Filter by ${title(a.agent)}`} onClick={() => by('agent', a.agent)} className={`flex items-center gap-2.5 ${pick}`}>
                          <AgentIcon name={title(a.agent)} size={22} />
                          <RoleIcon agent={a.agent} size={14} />
                          <span className="w-24 truncate">{title(a.agent)}</span>
                        </button>
                        <RateText rate={a.maps} />
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.toggle}
      </section>
    </>
  )
}
