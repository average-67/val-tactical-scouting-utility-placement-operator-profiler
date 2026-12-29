import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { createFileRoute } from '@tanstack/react-router'
import { type Player, usePlayers } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { splitCsv } from '@/lib/text/format'
import { ok } from '@/lib/query/api'
import { matchesAgent } from '@/lib/game/agents'
import { fought, snipersFirst, styles, type Fought } from '@/components/players/fights-data'
import { useArrival } from '@/hooks/use-arrival'
import { BigRoundsBlock } from '@/components/players/big-rounds'
import { AgentPools } from '@/components/players/agent-pools'
import { PlayerCard } from '@/components/players/player-card'
import { MapAgentsBlock, ScoreboardBlock } from '@/components/players/players-fights'
import { TradeGridBlock } from '@/components/players/trade-grid'
import { FaceRow, NotListed, PlayersVerdict } from '@/components/players/players-sections'
import { UsageBlock } from '@/components/utility/usage'

export const Route = createFileRoute('/teams/$team/players')({
  validateSearch: pageSearch(...PAGE_KEYS.players),
  component: Players,
})

function Players() {
  const { team } = Route.useParams()
  const { window, map, player, agent: agentParam } = Route.useSearch()
  const agent = splitCsv(agentParam)
  const q = usePlayers(team, { window, map })
  const p = ok(q.data)
  const roster = fought(p?.players ?? [])
  const matching = <T extends Player>(players: T[]) =>
    players
      .map((pl) => ({ ...pl, agents: pl.agents.filter((x) => matchesAgent(x.agent, agent)) }))
      .filter((pl) => !agent.length || pl.agents.length > 0)
  const inside = roster.length > 0
  const asked = splitCsv(player)[0]
  const listed = matching(p?.players ?? [])
  const navigate = Route.useNavigate()
  return (
    <>
      <PageHead
        scope={scopeOf(q.data)}
        filters={['map', 'agent']}
        map={map}
        detail
        sub={
          p && !inside
            ? 'Who plays which agent, and how often.'
            : 'Pick a player to see how they fight and what they play.'
        }
      />
      <Status pending={q.isPending} res={q.data} />
      {p && (
        <NotListed
          team={team}
          lineup={p.players}
          listed={listed}
          asked={asked}
          agents={agent}
          onAnyAgent={() => navigate({ search: (s) => ({ ...s, agent: undefined }) })}
        />
      )}
      {p && inside && (
        <Body
          team={team}
          window={window}
          roster={roster}
          players={snipersFirst(matching(roster))}
          map={map}
          asked={asked}
        />
      )}
      {p && !inside && <AgentPools players={listed} asked={asked} />}
    </>
  )
}

type BodyProps = {
  team: string
  window?: string
  roster: Fought[]
  players: Fought[]
  map?: string
  asked?: string
}

function Body({ team, window, roster, players, map, asked }: BodyProps) {
  const style = styles(roster)
  const navigate = Route.useNavigate()
  const setOpen = (player: string) =>
    navigate({ search: (s) => ({ ...s, player }), replace: true, resetScroll: false })
  const open = asked ? players.find((x) => x.name === asked) : players[0]
  const at = useArrival<HTMLDivElement>(open && asked, 'start')
  return (
    <>
      <PlayersVerdict players={roster} />
      {players.length > 0 && (
        <div ref={at} className="mt-(--g) grid scroll-mt-36 gap-3">
          <FaceRow players={players} open={open?.name ?? ''} onOpen={setOpen} />
          {open && (
            <PlayerCard key={open.name} p={open} styles={style.get(open.name) ?? []} map={map} />
          )}
        </div>
      )}
      <ScoreboardBlock players={players} />
      <div className="mt-(--g)">
        <UsageBlock team={team} window={window} map={map} />
      </div>
      <div className="mt-(--g)">
        <BigRoundsBlock players={players} />
      </div>
      <MapAgentsBlock players={players} />
      <div className="mt-(--g)">
        <TradeGridBlock players={players} roster={roster} />
      </div>
    </>
  )
}
