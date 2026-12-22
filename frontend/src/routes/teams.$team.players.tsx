import { pageSearch } from '@/lib/nav/page-search'
import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { usePlayerPlaces, usePlayers } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { splitCsv } from '@/lib/text/format'
import { ok } from '@/lib/query/api'
import { matchesAgent } from '@/lib/game/agents'
import { fought, styles, type Fought } from '@/components/players/fights-data'
import { Note } from '@/components/shared/layout'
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
  const p = ok(q.data)
  const roster = fought(p?.players ?? [])
  const shown = roster
    .filter((pl) => !player.length || player.includes(pl.name))
    .map((pl) => ({ ...pl, agents: pl.agents.filter((x) => matchesAgent(x.agent, agent)) }))
    .filter((pl) => !agent.length || pl.agents.length > 0)
  return (
    <>
      <PageHead
        scope={scopeOf(q.data)}
        filters={['player', 'agent']}
        sub="Pick a player to see how they fight and what they play."
      />
      <Status pending={q.isPending} res={q.data} />
      {p && <Body roster={roster} players={shown} team={team} window={window} map={map} />}
    </>
  )
}

type BodyProps = {
  roster: Fought[]
  players: Fought[]
  team: string
  window?: string
  map?: string
}

function Body({ roster, players, team, window, map }: BodyProps) {
  const style = styles(roster)
  const [asked, setOpen] = useState<string>()
  const open = players.find((x) => x.name === asked) ?? players[0]
  return (
    <>
      <PlayersVerdict players={roster} />
      {roster.length > 0 && players.length === 0 && <Note>No player matches these filters.</Note>}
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

function PlacesDate() {
  const fetched = ok(usePlayerPlaces({ query: { staleTime: Infinity } }).data)?.fetched
  return fetched ? (
    <p className="mt-(--g) text-caption text-faint">Countries and regions as of {fetched}.</p>
  ) : null
}
