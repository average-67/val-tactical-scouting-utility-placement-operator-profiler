import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import type { HistoryMap, HistorySeries } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { MapImage } from '@/components/shared/map-image'
import { TeamTag } from '@/components/teams/team-tag'
import { useTeamList } from '@/hooks/use-teams'
import { pickedWord, vetoSentence } from '@/lib/text/history-text'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const resultWord = (won: boolean | null) => (won === null ? 'Unknown' : won ? 'Won' : 'Lost')
const resultTone = (won: boolean | null) =>
  won === null ? 'text-faint' : won ? 'text-positive' : 'text-negative'

function Agents({ names, label }: { names: string[]; label: string }) {
  return (
    <span className="flex items-center gap-0.5" role="img" aria-label={label}>
      {names.map((a) => (
        <AgentIcon key={a} name={a} size={20} />
      ))}
    </span>
  )
}

function MapLine({ m, team, opponent }: { m: HistoryMap; team: string; opponent: string }) {
  const picked = pickedWord(m.picked_by, team, opponent)
  return (
    <li className="grid gap-x-3 gap-y-1.5 py-2 sm:grid-cols-[minmax(0,12rem)_1fr]">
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
          {m.score.x}/{m.score.n} rounds
        </span>
        <Agents names={m.agents} label={`${team} agents`} />
        <span className="text-caption text-faint">against</span>
        <Agents names={m.their_agents} label={`${opponent} agents`} />
      </div>
    </li>
  )
}

export function SeriesRow({
  s,
  team,
  id,
  showOpponent = true,
}: {
  s: HistorySeries
  team: string
  id: string
  showOpponent?: boolean
}) {
  const [open, setOpen] = useState(false)
  const { name, options } = useTeamList()
  const [us, them] = [name(team), name(s.opponent)]
  const tag = options.find((o) => o.slug === s.opponent)?.tag ?? s.opponent.slice(0, 3)
  return (
    <li className="border-t border-border first:border-t-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span
          className={cn(
            'grid min-w-0 flex-1 gap-1 sm:items-center sm:gap-3',
            showOpponent
              ? 'sm:grid-cols-[6.5rem_minmax(0,1fr)_auto]'
              : 'sm:grid-cols-[6.5rem_minmax(0,1fr)]',
          )}
        >
          <span className="text-label text-muted-foreground">{s.date}</span>
          {showOpponent && <TeamTag tag={tag} slug={s.opponent} name={them} />}
          <span className="flex flex-wrap items-center gap-2">
            <span className={cn('font-medium', resultTone(s.won))}>{resultWord(s.won)}</span>
            <span className="xn">
              {s.score.x}/{s.score.n} maps
            </span>
            <span className="flex gap-1">
              {s.maps.map((m) => (
                <MapImage key={m.number + m.map} map={m.map} width={32} height={16} />
              ))}
            </span>
          </span>
        </span>
        <ChevronDown
          className={cn('size-4 shrink-0 text-faint transition-transform', open && 'rotate-180')}
          aria-hidden
        />
      </button>
      {open && (
        <div id={id} className="pb-3 pl-0 sm:pl-[6.5rem]">
          <p className="text-caption text-faint">{s.event}</p>
          <ul className="divide-y divide-border">
            {s.maps.map((m) => (
              <MapLine key={m.number + m.map} m={m} team={us} opponent={them} />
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
        </div>
      )}
    </li>
  )
}
