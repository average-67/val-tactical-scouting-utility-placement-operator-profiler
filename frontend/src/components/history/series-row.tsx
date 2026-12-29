import type { HistoryMap, HistorySeries, MapPlayer } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { MapImage } from '@/components/shared/map-image'
import { useTeamList } from '@/hooks/use-teams'
import { RoundStrip } from '@/components/history/round-strip'
import { ReviewLines } from '@/components/history/review-lines'
import { still } from '@/lib/game/head-art'
import { pickedWord, vetoSentence } from '@/lib/text/history-text'
import { capitalise, mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const resultWord = (won: boolean | null) => (won === null ? 'Unknown' : won ? 'Won' : 'Lost')
const resultTone = (won: boolean | null) =>
  won === null ? 'text-faint' : won ? 'text-positive' : 'text-negative'

type AgentsProps = { names: string[]; label: string }

function Agents({ names, label }: AgentsProps) {
  return (
    <span
      className="flex items-center gap-0.5"
      role="img"
      aria-label={`${label}: ${names.map(capitalise).join(', ')}`}
    >
      {names.map((a) => (
        <AgentIcon key={a} name={a} size={20} />
      ))}
    </span>
  )
}

/** What each of them did on the map, where the round detail has it. */
const Lines = ({ players }: { players: MapPlayer[] }) => (
  <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
    {players.map((p) => (
      <li key={p.name} className="flex items-center gap-1.5">
        {p.agent && <AgentIcon name={p.agent} size={20} />}
        <span className="font-medium">{p.name}</span>
        <span className="xn">
          {p.kills} / {p.deaths} / {p.assists}
        </span>
      </li>
    ))}
  </ul>
)

type MapLineProps = { m: HistoryMap; team: string; opponent: string }

function MapLine({ m, team, opponent }: MapLineProps) {
  const picked = pickedWord(m.picked_by, team, opponent)
  return (
    <li className="grid gap-x-3 gap-y-1.5 py-2 @md:grid-cols-[minmax(0,12rem)_1fr]">
      <div className="flex min-w-0 items-center gap-2">
        <MapImage map={m.map} width={40} height={20} />
        <span className="min-w-0">
          <span className="block truncate font-medium">{mapTitle(m.map)}</span>
          <span className="block text-caption text-faint">{picked}</span>
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={cn('font-medium', resultTone(m.won))}>{resultWord(m.won)}</span>
        <span className="xn">
          {m.score.count}/{m.score.total} rounds
        </span>
        {m.players.length > 0 ? (
          <Lines players={m.players} />
        ) : (
          <Agents names={m.agents} label={`${team} agents`} />
        )}
        <span className="text-caption text-faint">against</span>
        <Agents names={m.their_agents} label={`${opponent} agents`} />
      </div>
      <RoundStrip rounds={m.rounds} team={team} />
    </li>
  )
}

type SeriesDetailProps = { s: HistorySeries; team: string }

export function SeriesDetail({ s, team }: SeriesDetailProps) {
  const { name } = useTeamList()
  const [us, them] = [name(team), name(s.opponent)]
  return (
    <>
      <ul className="divide-y divide-border">
        {s.games.map((m) => (
          <MapLine key={m.game_number + m.map} m={m} team={us} opponent={them} />
        ))}
      </ul>
      {s.veto.length > 0 ? (
        <ol className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-label text-muted-foreground">
          {s.veto.map((v) => (
            <li key={v.step}>
              {v.step}. {vetoSentence(v, us, them)}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-2 text-label text-faint">No veto recorded for this series.</p>
      )}
      {s.review && <ReviewLines team={team} series={s.key} />}
    </>
  )
}

type SeriesArtProps = { s: HistorySeries; className?: string }

/** The first map of the series. */
export const SeriesArt = ({ s, className }: SeriesArtProps) =>
  s.games[0] ? <img src={still(s.games[0].map)} alt="" className={className} /> : null
