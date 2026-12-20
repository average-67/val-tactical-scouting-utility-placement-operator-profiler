import { pageSearch } from '@/lib/nav/page-search'
import { createFileRoute } from '@tanstack/react-router'
import { usePlayers } from '@/api/generated'
import type { PlayersOut } from '@/api/generated'
import { Grid2 } from '@/components/shared/layout'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { splitCsv } from '@/lib/text/format'
import { ok } from '@/lib/query/api'
import { matchesAgent } from '@/lib/game/agents'
import { agentColumns, leanings, topPlayers } from '@/components/players/players-data'
import {
  AgentHeatBlock,
  PlayersKpis,
  PlayersVerdict,
  PoolsCard,
  RolesBlock,
} from '@/components/players/players-sections'

export const Route = createFileRoute('/teams/$team/players')({
  validateSearch: pageSearch('window', 'map', 'player', 'agent'),
  component: Players,
})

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
  return (
    <>
      <PlayersVerdict leans={leanings(p.players)} />
      <PlayersKpis tops={topPlayers(p.players)} />
      <Grid2>
        <AgentHeatBlock players={p.players} cols={agentColumns(p.players)} />
        <RolesBlock players={p.players} />
      </Grid2>
      <PoolsCard players={p.players} onFilter={onFilter} />
    </>
  )
}
