import type { HistoryMap, MapPlayer } from '@/api/generated'
import { FIGHTS } from '@/components/dash/widgets'
import { AgentIcon } from '@/components/shared/agent-icon'
import { GoLink, GoPicture } from '@/components/shared/go'
import { Note, SubHead } from '@/components/shared/layout'
import { TeamName } from '@/components/shared/names'
import { Plot } from '@/components/shared/plots'
import { useLineup } from '@/hooks/use-lineup'
import { useLinks } from '@/hooks/use-links'
import { useTeamList } from '@/hooks/use-teams'
import { useTheirMatch } from '@/hooks/use-their-match'
import type { TipCard } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import type { MatchPartProps } from './part'
import { UsedMost } from './used-most'

const fightsOf = (p: MapPlayer) => [p.kills, p.deaths, p.assists]

function playerCard(p: MapPlayer): TipCard {
  return {
    title: p.name,
    sub: p.agent ? capitalise(p.agent) : undefined,
    picture: p.agent && <AgentIcon name={p.agent} size={36} className="rounded-full" />,
    count: unitCount(p.rounds, 'rounds'),
    rows: [
      ...FIGHTS.map(({ name, look }, i) => ({ name, look, value: String(fightsOf(p)[i]) })),
      { name: 'Damage a round', value: String(Math.round(p.damage / Math.max(p.rounds, 1))) },
    ],
  }
}

type FightsProps = { players: MapPlayer[]; team: string; map: string; most: number }

function Fights({ players, team, map, most }: FightsProps) {
  const { name } = useTeamList()
  const { player } = useLineup(team)
  const links = useLinks(team)
  return (
    <Plot
      label={`Kills, deaths and assists of ${name(team)}`}
      bars={FIGHTS}
      most={most}
      items={players.map((p) => ({
        key: p.name,
        values: fightsOf(p),
        go: player(p.name),
        tip: playerCard(p),
        picture: p.agent && <AgentIcon name={p.agent} size={40} className="rounded-full" />,
        name: p.name,
        note: p.agent && (
          <GoLink go={links.agent(p.agent, map)} className="z-2">
            {capitalise(p.agent)}
          </GoLink>
        ),
      }))}
    />
  )
}

type AgentsProps = { agents: string[]; team: string; map: string }

function Agents({ agents, team, map }: AgentsProps) {
  const { name } = useTeamList()
  const links = useLinks(team)
  return (
    <div className="grid gap-3">
      <Note>
        {agents.length
          ? `Only the agents of ${name(team)} are in the data.`
          : `The players of ${name(team)} are not in the data.`}
      </Note>
      <div className="flex flex-wrap gap-2">
        {agents.map((a) => (
          <GoPicture key={a} go={links.agent(a, map)} label={capitalise(a)}>
            <AgentIcon name={a} size={40} />
          </GoPicture>
        ))}
      </div>
    </div>
  )
}

const playersOn = (map: string, games: HistoryMap[] = []) =>
  games.find((m) => m.map === map)?.players ?? []

export function Players({ s, game, team }: MatchPartProps) {
  const theirs = useTheirMatch(s, team)
  const sides = [
    { slug: team, players: game.players, agents: game.agents },
    {
      slug: s.opponent,
      players: playersOn(game.map, theirs.s?.games),
      agents: game.their_agents,
    },
  ]
  const most = Math.max(1, ...sides.flatMap(({ players }) => players.flatMap(fightsOf)))
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-6 @3xl:grid-cols-2">
        {sides.map(({ slug, players, agents }) => (
          <section key={slug} className="min-w-0">
            <SubHead>
              <TeamName slug={slug} />
            </SubHead>
            {players.length > 0 ? (
              <Fights players={players} team={slug} map={game.map} most={most} />
            ) : (
              !(slug === s.opponent && theirs.pending) && (
                <Agents agents={agents} team={slug} map={game.map} />
              )
            )}
          </section>
        ))}
      </div>
      <UsedMost m={game} team={team} opponent={s.opponent} />
    </div>
  )
}
