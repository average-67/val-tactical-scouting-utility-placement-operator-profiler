import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { HistoryMap, HistorySeries } from '@/api/generated'
import { useCarriedSearch } from '@/hooks/use-carried-search'
import { KdaTable } from '@/components/history/kda-table'
import { RoundStrip } from '@/components/history/round-strip'
import { VetoStrip } from '@/components/history/veto-strip'
import { AgentIcon } from '@/components/shared/agent-icon'
import { CastIcon } from '@/components/shared/icons'
import { Share } from '@/components/shared/share'
import { usePick } from '@/hooks/use-pick'
import { usePageSearch, useTab, useTeamList } from '@/hooks/use-teams'
import { still } from '@/lib/game/head-art'
import { abilityTitle } from '@/lib/map/layer'
import { staysInTab } from '@/lib/nav/go'
import { teamTarget } from '@/lib/nav/nav'
import { gamesLine, tip } from '@/lib/stats/tip'
import { capitalise, mapTitle } from '@/lib/text/format'

type PartProps = { title: string; aside?: ReactNode; children: ReactNode }

const Part = ({ title, aside, children }: PartProps) => (
  <section className="@container min-w-0 rounded-md bg-raised p-3 sm:p-4">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <h3 className="text-section font-semibold">{title}</h3>
      {aside}
    </div>
    {children}
  </section>
)

type AgentsProps = { names: string[]; team: string }

function Agents({ names, team }: AgentsProps) {
  return (
    <p className="flex flex-wrap items-center gap-1 text-label text-muted-foreground">
      <span className="mr-1">{team} played</span>
      {names.map((a) => (
        <AgentIcon key={a} name={a} size={24} />
      ))}
    </p>
  )
}

type MapProps = { m: HistoryMap; team: string; opponent: string }

function UsedMost({ m, team, opponent }: MapProps) {
  const { name } = useTeamList()
  const { window } = usePageSearch()
  const carried = useCarriedSearch(team, true)
  const onUtility = useTab() === 'utility'
  if (m.utility.length === 0) return null
  return (
    <Part title={`Utility ${name(team)} used most on ${mapTitle(m.map)}`}>
      <ul className="grid gap-2 @lg:grid-cols-3 @[52rem]:grid-cols-5">
        {m.utility.map(({ ability, agent, casts, rounds }) => {
          const caster = m.players.find((p) => p.agent === agent)?.name
          return (
            <li key={ability}>
              <Link
                {...teamTarget(team, 'utility', {
                  ...carried,
                  window,
                  map: m.map,
                  ability,
                  against: opponent,
                })}
                onClick={(e) => onUtility && staysInTab(e) && scrollTo(0, 0)}
                data-tip={tip(
                  `${capitalise(agent)}'s ${abilityTitle(ability).toLowerCase()}`,
                  `${casts} casts${caster ? ` by ${caster}` : ''}`,
                  gamesLine(rounds, 'rounds'),
                )}
                className="tap flex items-center gap-3.5 rounded-md border border-transparent bg-card p-2.5 no-underline hover:border-brand hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring"
              >
                <CastIcon agent={agent} ability={ability} size={32} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{abilityTitle(ability)}</span>
                  <span className="flex flex-wrap gap-x-2 text-caption text-muted-foreground">
                    <span className="text-foreground">{casts} casts</span>
                    <Share share={rounds} unit="rounds" />
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </Part>
  )
}

function MapDetail({ m, team, opponent }: MapProps) {
  const { name } = useTeamList()
  return (
    <>
      <Part
        title={`${m.rounds.length > 0 ? 'Rounds' : 'Agents'} on ${mapTitle(m.map)}`}
        aside={
          <>
            {m.players.length === 0 && <Agents names={m.agents} team={name(team)} />}
            <Agents names={m.their_agents} team={name(opponent)} />
          </>
        }
      >
        <RoundStrip rounds={m.rounds} team={team} opponent={opponent} />
      </Part>
      <UsedMost m={m} team={team} opponent={opponent} />
    </>
  )
}

type SeriesDetailProps = { s: HistorySeries; team: string }

export function SeriesDetail({ s, team }: SeriesDetailProps) {
  const { pick, setPick } = usePick('matchOn')
  const shown = s.games.find((m) => m.map === pick) ?? s.games[0]
  const fights = s.games.some((m) => m.players.length > 0)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      {s.veto.length > 0 && (
        <Part title="Picks and bans">
          <VetoStrip steps={s.veto} team={team} opponent={s.opponent} />
        </Part>
      )}
      <Part title={fights ? 'Kills / deaths / assists' : 'Maps'}>
        <KdaTable games={s.games} team={team} shown={shown} onShow={(m) => setPick(m.map)} />
      </Part>
      <MapDetail key={shown.map} m={shown} team={team} opponent={s.opponent} />
    </div>
  )
}

type SeriesArtProps = { s: HistorySeries; className?: string }

/** The first map of the series. */
export const SeriesArt = ({ s, className }: SeriesArtProps) =>
  s.games[0] ? <img src={still(s.games[0].map)} alt="" className={className} /> : null
