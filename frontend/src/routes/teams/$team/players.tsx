import { MapChoice } from '@/components/filters/map-choice'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { createFileRoute } from '@tanstack/react-router'
import { type Player, type PlayersOut, usePlayers } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { splitCsv } from '@/lib/text/format'
import { ok } from '@/lib/query/api'
import { matchesAgent } from '@/lib/game/agents'
import {
  fought,
  isFought,
  snipersFirst,
  styles,
  type Fought,
} from '@/components/players/fights/fights-data'
import { useArrival } from '@/hooks/screen/use-arrival'
import { BigRoundsBlock } from '@/components/players/fights/big-rounds'
import { AgentTile, PlayerGuns, PlayerHero, PlayerPlaces } from '@/components/players/player-card'
import { MapAgentsBlock, ScoreboardBlock } from '@/components/players/fights/players-fights'
import { TradeGridBlock } from '@/components/players/fights/trade-grid'
import { AssistGrid } from '@/components/players/fights/assist-grid'
import { AgentPools } from '@/components/players/agent-pools'
import { NextFive } from '@/components/players/next-five'
import { FaceRow, NotListed } from '@/components/players/players-sections'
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
  const five = p?.next_five ?? []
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
            : 'Choose a player: how they fight, and what they play.'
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
          newer={listed.filter((x) => !isFought(x))}
          map={map}
          asked={asked}
          five={five}
          last={p.next_last}
          lineup={p.players}
          assists={p.assists}
        />
      )}
      {p && inside && <AgentPools players={listed.filter((x) => !isFought(x))} />}
      {p && !inside && map && five.length > 0 && (
        <Bento page="agent-pools">
          <Tile id="next" span={12}>
            <NextFive five={five} map={map} last={p.next_last} />
          </Tile>
        </Bento>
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
  newer: Player[]
  map?: string
  asked?: string
  five: PlayersOut['next_five'] & {}
  last: PlayersOut['next_last']
  lineup: Player[]
  assists: PlayersOut['assists']
}

function Body(props: BodyProps) {
  const { team, window, roster, players, newer, map, asked, five, last, lineup, assists } = props
  const style = styles(roster)
  const navigate = Route.useNavigate()
  const setOpen = (player: string) =>
    navigate({ search: (s) => ({ ...s, player }), replace: true, resetScroll: false })
  const faces: Player[] = [...players, ...newer]
  const open = asked ? faces.find((x) => x.name === asked) : faces[0]
  const at = useArrival<HTMLDivElement>(open && asked, 'start')
  const known = style.get(open?.name ?? '') ?? []
  const also = open?.agents.slice(1, 3) ?? []
  return (
    <>
      {faces.length > 0 && (
        <div ref={at} className="mt-(--g) scroll-mt-36">
          <FaceRow players={faces} open={open?.name ?? ''} onOpen={setOpen} />
        </div>
      )}
      {open && (
        <Bento page="players">
          <Tile id="player" span={also.length ? 8 : 12} tall narrow="row">
            <PlayerHero key={open.name} p={open} styles={known} map={map} />
          </Tile>
          {also.map((a, i) => (
            <Tile key={a.agent} id={`agent-${i + 2}`} span={4} tall={also.length === 1}>
              <AgentTile p={open} a={a} />
            </Tile>
          ))}
          {map && five.length > 0 && (
            <Tile id="next" span={12}>
              <NextFive five={five} map={map} last={last} />
            </Tile>
          )}
          {!map && (
            <Tile id="next" span={12}>
              <MapChoice team={team} window={window} title="Which agents next on each map?" />
            </Tile>
          )}
          {isFought(open) && (
            <Tile id="guns" span={6}>
              <PlayerGuns p={open} styles={known} map={map} />
            </Tile>
          )}
          {isFought(open) && (
            <Tile id="places" span={6}>
              <PlayerPlaces p={open} map={map} />
            </Tile>
          )}
          <Tile id="stats" span={12}>
            <ScoreboardBlock players={players} />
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
          <Tile id="assists" span={12}>
            <AssistGrid players={lineup} pairs={assists} open={open.name} />
          </Tile>
        </Bento>
      )}
    </>
  )
}
