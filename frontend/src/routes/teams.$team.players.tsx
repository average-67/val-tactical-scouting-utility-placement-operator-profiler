import { pageSearch } from '@/lib/nav/page-search'
import { useState } from 'react'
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
import { FaceRow, PlayersVerdict } from '@/components/players/players-sections'

export const Route = createFileRoute('/teams/$team/players')({
  validateSearch: pageSearch('window', 'map', 'player', 'agent'),
  component: Players,
})

function Players() {
  const { team } = Route.useParams()
  const { window, map, player: playerParam, agent: agentParam } = Route.useSearch()
  const [player, agent] = [splitCsv(playerParam), splitCsv(agentParam)]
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
        sub="Pick a player to see how they fight and what they play."
      />
      <Status pending={q.isPending} res={q.data} />
      {p && <Body p={p} team={team} window={window} map={map} />}
    </>
  )
}

type BodyProps = { p: PlayersOut; team: string; window?: string; map?: string }

function Body({ p, team, window, map }: BodyProps) {
  const players = fought(p.players)
  const style = styles(players)
  const [asked, setOpen] = useState<string>()
  const open = players.find((x) => x.name === asked) ?? players[0]
  return (
    <>
      <PlayersVerdict players={players} />
      {open && (
        <div className="mt-(--g) grid gap-3">
          <FaceRow players={players} open={open.name} onOpen={setOpen} />
          <PlayerCard key={open.name} p={open} styles={style.get(open.name) ?? []} />
        </div>
      )}
      <ScoreboardBlock players={players} onPick={setOpen} />
      <div className="mt-(--g)">
        <BigRoundsBlock players={players} />
      </div>
      <MapAgentsBlock players={players} />
      <div className="mt-(--g)">
        <TradeGridBlock players={players} />
      </div>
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
