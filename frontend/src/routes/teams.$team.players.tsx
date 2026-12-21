import { pageSearch } from '@/lib/nav/page-search'
import { createFileRoute } from '@tanstack/react-router'
import { usePlayerPlaces, usePlayers } from '@/api/generated'
import type { PlayersOut } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { splitCsv } from '@/lib/text/format'
import { ok } from '@/lib/query/api'
import { matchesAgent } from '@/lib/game/agents'
import { fought, styles } from '@/components/players/fights-data'
import { BigRoundsBlock } from '@/components/players/big-rounds'
import { PlayerCard } from '@/components/players/player-card'
import { MapAgentsBlock, RecentBlock, ScoreboardBlock } from '@/components/players/players-fights'
import { TradeGridBlock } from '@/components/players/trade-grid'
import { PlayersVerdict } from '@/components/players/players-sections'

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
      <PageHead
        scope={scopeOf(q.data)}
        filters={['map', 'player', 'agent']}
        sub="How each player fights, what they like to play and where, and how they played their last maps."
      />
      <Status pending={q.isPending} res={q.data} />
      {p && (
        <Body
          p={p}
          team={team}
          window={window}
          map={map}
          onPick={(v) => navigate({ search: (x) => ({ ...x, player: toggle(x.player, v) }) })}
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
  onPick: (name: string) => void
}

function Body({ p, team, window, map, onPick }: BodyProps) {
  const players = fought(p.players)
  const style = styles(players)
  return (
    <>
      <PlayersVerdict players={players} />
      <ScoreboardBlock players={players} onPick={onPick} />
      <div className="mt-(--g)">
        <BigRoundsBlock players={players} />
      </div>
      <div className="mt-(--g) grid grid-cols-[minmax(0,1fr)] gap-(--g) lg:grid-cols-2 2xl:grid-cols-3">
        {players.map((pl) => (
          <PlayerCard key={pl.name} p={pl} styles={style.get(pl.name) ?? []} />
        ))}
      </div>
      <div className="mt-(--g)">
        <TradeGridBlock players={players} />
      </div>
      <MapAgentsBlock players={players} />
      <RecentBlock players={players} team={team} window={window} map={map} />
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
