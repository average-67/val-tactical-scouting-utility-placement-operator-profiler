import { pageSearch } from '@/lib/nav/page-search'
import { createFileRoute } from '@tanstack/react-router'
import { usePlayerPlaces, usePlayers } from '@/api/generated'
import type { PlayersOut } from '@/api/generated'
import { useState } from 'react'
import { Grid2, Seg } from '@/components/shared/layout'
import {
  CompareBlock,
  FlashDuelsBlock,
  LurkBlock,
  ReviewBlock,
} from '@/components/players/players-more'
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
  const [tab, setTab] = useState<'scout' | 'review'>('scout')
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
      <PageHead scope={scopeOf(q.data)} filters={['map', 'player', 'agent']}>
        <Seg
          label="Players view"
          value={tab}
          options={[
            ['scout', 'Scout'],
            ['review', 'Review'],
          ]}
          onChange={setTab}
        />
      </PageHead>
      <Status pending={q.isPending} res={q.data} />
      {p && (
        <Body
          p={p}
          team={team}
          window={window}
          map={map}
          tab={tab}
          onFilter={(key, v) => navigate({ search: (x) => ({ ...x, [key]: toggle(x[key], v) }) })}
        />
      )}
    </>
  )
}

type BodyProps = {
  p: PlayersOut
  team: string
  window?: string
  map?: string
  tab: 'scout' | 'review'
  onFilter: (key: 'player' | 'agent', v: string) => void
}

function Body({ p, team, window, map, tab, onFilter }: BodyProps) {
  if (tab === 'review')
    return (
      <ReviewBlock team={team} window={window} map={map} agents={agentColumns(p.players, 30)} />
    )
  return (
    <>
      <PlayersVerdict leans={leanings(p.players)} />
      <PlayersKpis tops={topPlayers(p.players)} />
      <Grid2>
        <AgentHeatBlock players={p.players} cols={agentColumns(p.players)} />
        <RolesBlock players={p.players} />
      </Grid2>
      <Grid2>
        <LurkBlock players={p.players} />
        <FlashDuelsBlock team={team} window={window} />
      </Grid2>
      <CompareBlock key={p.players.map((x) => x.name).join()} players={p.players} />
      <PoolsCard players={p.players} onFilter={onFilter} />
      <PlacesDate />
    </>
  )
}

// the date the players' countries and regions were taken
function PlacesDate() {
  const fetched = ok(usePlayerPlaces({ query: { staleTime: Infinity } }).data)?.fetched
  return fetched ? (
    <p className="mt-(--g) text-caption text-faint">Countries and regions as of {fetched}.</p>
  ) : null
}
