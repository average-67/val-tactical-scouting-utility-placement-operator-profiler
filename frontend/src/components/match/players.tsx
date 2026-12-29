import type { HistoryMap } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { GoLink, GoPicture } from '@/components/shared/go'
import { Note, SubHead } from '@/components/shared/layout'
import { useLinks } from '@/hooks/use-links'
import { useTeamList } from '@/hooks/use-teams'
import { useTheirMatch } from '@/hooks/use-their-match'
import { capitalise, mapTitle } from '@/lib/text/format'
import { KdaTable } from './kda-table'
import type { MatchPartProps } from './part'
import { UsedMost } from './used-most'

type TeamTableProps = { games: HistoryMap[]; team: string; shown: string }

function TeamTable({ games, team, shown }: TeamTableProps) {
  const { name } = useTeamList()
  const links = useLinks()
  const recorded = games.some((m) => m.players.length > 0)
  return (
    <section className="min-w-0">
      <SubHead>
        <GoLink go={links.team(team)}>{name(team)}</GoLink>
      </SubHead>
      {recorded ? (
        <KdaTable
          label={`Kills, deaths and assists of ${name(team)} on each map`}
          games={games}
          team={team}
          shown={shown}
        />
      ) : (
        <Note>The kills, deaths and assists of {name(team)} are not in the data.</Note>
      )}
    </section>
  )
}

type AgentsProps = { agents: string[]; team: string; map: string }

function Agents({ agents, team, map }: AgentsProps) {
  const { name } = useTeamList()
  const links = useLinks(team)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-20 sm:w-32">
        <GoLink go={links.team(team)}>{name(team)}</GoLink>
      </span>
      {agents.length === 0 && <Note>The agents are not in the data.</Note>}
      {agents.map((a) => (
        <GoPicture key={a} go={links.agent(a, map)} label={capitalise(a)}>
          <AgentIcon name={a} size={32} />
        </GoPicture>
      ))}
    </div>
  )
}

export function Players({ s, game, team }: MatchPartProps) {
  const { name } = useTeamList()
  const links = useLinks()
  const theirs = useTheirMatch(s, team)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <TeamTable games={s.games} team={team} shown={game.map} />
      {theirs.s && <TeamTable games={theirs.s.games} team={s.opponent} shown={game.map} />}
      {!theirs.s && !theirs.pending && (
        <Note>
          {name(s.opponent)} is not in the data for this match, so its players are not shown.
        </Note>
      )}
      <section>
        <SubHead>
          Agents on <GoLink go={links.map(game.map)}>{mapTitle(game.map)}</GoLink>
        </SubHead>
        <div className="grid gap-2">
          <Agents agents={game.agents} team={team} map={game.map} />
          <Agents agents={game.their_agents} team={s.opponent} map={game.map} />
        </div>
      </section>
      <UsedMost m={game} team={team} opponent={s.opponent} />
    </div>
  )
}
