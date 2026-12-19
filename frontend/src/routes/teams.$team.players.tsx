import { PlayerFlag } from '@/components/shared/player-flag'
import { pageSearch } from '@/lib/nav/page-search'
import { createFileRoute } from '@tanstack/react-router'
import { usePlayers } from '@/api/generated'
import type { Rate, PlayersOut } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { BarList } from '@/components/shared/bars'
import { Block, Grid2, KpiStrip, Verdict } from '@/components/shared/layout'
import { RoleGlyph, RoleIcon } from '@/components/shared/icons'
import { useTop } from '@/hooks/use-top'
import type { Line } from '@/components/shared/layout'
import { RateText } from '@/components/shared/rate'
import { PageHead, scopeOf, Status } from '@/components/page-head/page-head'
import { HeatCell, HeatCellLegend, Kpi } from '@/components/shared/viz'
import { splitCsv, capitalise } from '@/lib/text/format'
import { percent, solid } from '@/lib/stats/rate'
import { ROLE_NAME } from '@/lib/game/val-assets'
import type { Role } from '@/lib/game/val-assets'
import { ok } from '@/lib/query/api'
import { matchesAgent } from '@/lib/game/agents'
import { roleShare } from '@/lib/stats/role-share'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Card } from '@/components/ui/card'

export const Route = createFileRoute('/teams/$team/players')({
  validateSearch: pageSearch('window', 'map', 'player', 'agent'),
  component: Players,
})

const pick =
  'cursor-pointer rounded-sm text-left hover:text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-ring'

const toggle = (list: string | undefined, v: string) => {
  const now = splitCsv(list)
  const next = now.includes(v) ? now.filter((x) => x !== v) : [...now, v]
  return next.join(',') || undefined
}

function Players() {
  const { team } = Route.useParams()
  const { window, map, player: playerParam, agent: agentParam } = Route.useSearch()
  const [player, agent] = [splitCsv(playerParam), splitCsv(agentParam)]
  const navigate = Route.useNavigate()
  const q = usePlayers(team, { window, map })
  const raw = ok(q.data)
  const p = raw && {
    ...raw,
    players: raw.players
      .filter((pl) => !player.length || player.includes(pl.name))
      .map((pl) => ({ ...pl, agents: pl.agents.filter((a) => matchesAgent(a.agent, agent)) })),
  }
  return (
    <>
      <PageHead scope={scopeOf(q.data)} filters={['map', 'player', 'agent']} />
      <Status pending={q.isPending} res={q.data} />
      {p && (
        <Body
          p={p}
          onFilter={(key, v) => navigate({ search: (x) => ({ ...x, [key]: toggle(x[key], v) }) })}
        />
      )}
    </>
  )
}

type BodyProps = {
  p: PlayersOut
  onFilter: (key: 'player' | 'agent', v: string) => void
}

function Body({ p, onFilter }: BodyProps) {
  const leans = p.players
    .flatMap((pl) => {
      const top = pl.agents[0]
      return top && solid(top.maps) && percent(top.maps) >= 50 ? [{ pl, top }] : []
    })
    .sort((a, b) => percent(b.top.maps) - percent(a.top.maps))
  const lines: Line[] = leans.slice(0, 3).map(({ pl, top }) => ({
    lead: `${pl.name} mostly plays ${capitalise(top.agent)}.`,
    rest: (
      <>
        <RateText rate={top.maps} /> of their maps.
      </>
    ),
  }))
  const total = new Map<string, number>()
  p.players.forEach((pl) =>
    pl.agents.forEach((a) => total.set(a.agent, (total.get(a.agent) ?? 0) + a.maps.x)),
  )
  const cols = [...total.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([a]) => a)
    .slice(0, 10)
  const rate = (pl: PlayersOut['players'][number], agent: string): Rate | undefined =>
    pl.agents.find((a) => a.agent === agent)?.maps
  const roles = (['duelist', 'initiator', 'controller', 'sentinel'] as Role[]).map((r) => ({
    role: r,
    rate: roleShare(p.players, r),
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
          <Kpi key={pl.name} label={`${pl.name} on ${capitalise(top.agent)}`} rate={top.maps} />
        ))}
      </KpiStrip>
      <Grid2>
        <Block
          title="Which agents does each player use?"
          sub="Share of the player's maps on each agent; hatched: fewer than 8 maps"
        >
          <div className="overflow-x-auto">
            <Table className="min-w-[460px] border-separate border-spacing-0">
              <TableHeader>
                <TableRow className="border-0">
                  <TableHead className="p-0" />
                  {cols.map((a) => (
                    <TableHead key={a} className="px-0.5 pt-0 pb-1 font-normal">
                      <span className="flex flex-col items-center gap-0.5 text-caption text-muted-foreground">
                        <AgentIcon name={a} size={28} />
                        {capitalise(a)}
                      </span>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {p.players.map((pl) => (
                  <TableRow key={pl.name} className="border-0">
                    <TableCell className="pr-2 font-medium">
                      <PlayerFlag handle={pl.name} />
                      {pl.name}
                    </TableCell>
                    {cols.map((a) => {
                      const r = rate(pl, a)
                      return r ? (
                        <HeatCell key={a} rate={r} />
                      ) : (
                        <TableCell key={a} className="p-0.5">
                          <div className="h-10" />
                        </TableCell>
                      )
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <HeatCellLegend />
        </Block>
        <Block
          title="Which roles do they play?"
          sub="Player-maps on agents of each role, out of all player-maps in the window"
        >
          <BarList
            items={roles.map(({ role, rate }) => ({
              key: role,
              label: ROLE_NAME[role],
              icon: <RoleGlyph role={role} size={20} />,
              rate,
            }))}
          />
        </Block>
      </Grid2>
      <Card asChild className="mt-4 overflow-x-auto shadow-1 p-5">
        <section>
          <h2 className="text-section font-semibold">Players and agent pools</h2>
          <Table className="mt-3 min-w-[520px]">
            <TableHeader>
              <TableRow>
                <TableHead>Player</TableHead>
                <TableHead className="text-right">Maps</TableHead>
                <TableHead className="pl-6">Agents, most played first</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.rows.map((pl) => (
                <TableRow key={pl.name} className="row-live align-top">
                  <TableCell className="py-2 font-medium">
                    <button
                      type="button"
                      aria-label={`Filter by ${pl.name}`}
                      onClick={() => onFilter('player', pl.name)}
                      className={pick}
                    >
                      <PlayerFlag handle={pl.name} />
                      {pl.name}
                    </button>
                  </TableCell>
                  <TableCell className="py-2 text-right">
                    <RateText rate={pl.played} compact />
                    <span className="xn"> maps</span>
                  </TableCell>
                  <TableCell className="py-2 pl-6">
                    <ul className="space-y-1.5">
                      {pl.agents.map((a) => (
                        <li key={a.agent} className="flex items-center gap-2.5">
                          <button
                            type="button"
                            aria-label={`Filter by ${capitalise(a.agent)}`}
                            onClick={() => onFilter('agent', a.agent)}
                            className={`flex items-center gap-2.5 ${pick}`}
                          >
                            <AgentIcon name={capitalise(a.agent)} size={22} />
                            <RoleIcon agent={a.agent} size={14} />
                            <span className="w-24 truncate">{capitalise(a.agent)}</span>
                          </button>
                          <RateText rate={a.maps} />
                        </li>
                      ))}
                    </ul>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {rows.toggle}
        </section>
      </Card>
    </>
  )
}
