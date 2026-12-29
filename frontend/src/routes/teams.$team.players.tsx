import { Bento, Tile } from '@/components/shared/bento'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { createFileRoute } from '@tanstack/react-router'
import { type Player, usePlayers } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { splitCsv } from '@/lib/text/format'
import { ok } from '@/lib/query/api'
import { matchesAgent } from '@/lib/game/agents'
import { fought, snipersFirst, styles, type Fought } from '@/components/players/fights-data'
import { Note } from '@/components/shared/layout'
import { AgentPools } from '@/components/players/agent-pools'
import { BigRoundsBlock } from '@/components/players/big-rounds'
import { AgentTile, PlayerGuns, PlayerHero, PlayerPlaces } from '@/components/players/player-card'
import { MapAgentsBlock, ScoreboardBlock } from '@/components/players/players-fights'
import { TradeGridBlock } from '@/components/players/trade-grid'
import { FaceRow } from '@/components/players/players-sections'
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
      {p && inside && (
        <Body
          team={team}
          window={window}
          roster={roster}
          players={snipersFirst(matching(roster))}
          map={map}
          asked={splitCsv(player)[0]}
        />
      )}
      {p && !inside && <AgentPools players={matching(p.players)} />}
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
  const open = players.find((x) => x.name === asked) ?? players[0]
  const known = style.get(open?.name ?? '') ?? []
  const also = open?.agents.slice(1, 3) ?? []
  return (
    <>
      {roster.length > 0 && players.length === 0 && <Note>No player matches these filters.</Note>}
      {open && (
        <>
          <div className="mt-(--g)">
            <FaceRow players={players} open={open.name} onOpen={setOpen} />
          </div>
          <Bento page="players">
            <Tile id="player" span={also.length ? 8 : 12} tall narrow="row">
              <PlayerHero key={open.name} p={open} styles={known} map={map} />
            </Tile>
            {also.map((a, i) => (
              <Tile key={a.agent} id={`agent-${i + 2}`} span={4} tall={also.length === 1}>
                <AgentTile p={open} a={a} />
              </Tile>
            ))}
            <Tile id="guns" span={5}>
              <PlayerGuns p={open} styles={known} />
            </Tile>
            <Tile id="places" span={7}>
              <PlayerPlaces p={open} map={map} />
            </Tile>
            <Tile id="stats" span={12}>
              <ScoreboardBlock players={players} onPick={setOpen} />
            </Tile>
            <Tile id="usage" span={12}>
              <UsageBlock team={team} window={window} map={map} />
            </Tile>
            <Tile id="agents" span={12}>
              <MapAgentsBlock players={players} />
            </Tile>
            <Tile id="rounds" span={12}>
              <BigRoundsBlock players={players} />
            </Tile>
            <Tile id="trades" span={12}>
              <TradeGridBlock players={players} roster={roster} />
            </Tile>
          </Bento>
        </>
      )}
    </>
  )
}
