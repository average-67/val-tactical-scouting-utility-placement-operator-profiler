import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import type { HistoryMap, HistorySeries } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { MapImage } from '@/components/shared/map-image'
import { TeamTag } from '@/components/teams/team-tag'
import { useTeamList } from '@/hooks/use-teams'
import { RoundStrip } from '@/components/history/round-strip'
import { ReviewLines } from '@/components/history/review-lines'
import { pickedWord, shortDate, vetoSentence } from '@/lib/text/history-text'
import { capitalise, mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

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

type MapLineProps = { m: HistoryMap; team: string; opponent: string }

function MapLine({ m, team, opponent }: MapLineProps) {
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
          {m.score.count}/{m.score.total} rounds
        </span>
        <Agents names={m.agents} label={`${team} agents`} />
        <span className="text-caption text-faint">against</span>
        <Agents names={m.their_agents} label={`${opponent} agents`} />
      </div>
      <RoundStrip rounds={m.rounds} team={team} />
    </li>
  )
}

type SeriesRowProps = { s: HistorySeries; team: string }

export function SeriesRow({ s, team }: SeriesRowProps) {
  const [open, setOpen] = useState(false)
  const { name, options } = useTeamList()
  const [us, them] = [name(team), name(s.opponent)]
  const tagOf = (slug: string) => options.find((o) => o.slug === slug)?.tag ?? slug.slice(0, 3)
  const lead = s.won === null ? '' : 'text-foreground'
  const [ours, theirs] = s.won === false ? ['', 'text-foreground'] : [lead, s.won ? '' : lead]
  return (
    <Collapsible asChild open={open} onOpenChange={setOpen}>
      <li className="border-t border-border bg-stripe first:border-t-0 even:bg-transparent">
        <CollapsibleTrigger className="row-live grid w-full grid-cols-[1rem_minmax(0,1fr)_auto_minmax(0,1fr)_1rem] items-center gap-x-2 gap-y-0.5 px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring sm:grid-cols-[5.5rem_minmax(0,1fr)_auto_minmax(0,1fr)_5.5rem] sm:gap-x-3">
          <span className="col-span-full font-label text-caption text-faint sm:col-span-1">
            {shortDate(s.date)}
          </span>
          <TeamTag
            tag={tagOf(team)}
            slug={team}
            name={us}
            current
            className="col-start-2 min-w-0 flex-row-reverse justify-self-end sm:col-start-auto"
          />
          <span className="font-label font-bold">
            <span className={cn('text-muted-foreground', ours)}>{s.score.count}</span>
            <span className="text-muted-foreground"> : </span>
            <span className={cn('text-muted-foreground', theirs)}>
              {s.score.total - s.score.count}
            </span>
          </span>
          <TeamTag
            tag={tagOf(s.opponent)}
            slug={s.opponent}
            name={them}
            className="min-w-0 text-muted-foreground"
          />
          <ChevronRight
            className={cn(
              'size-4 shrink-0 justify-self-end text-faint transition-transform',
              open && 'rotate-90',
            )}
            aria-hidden
          />
        </CollapsibleTrigger>
        <CollapsibleContent className="px-3 pb-3">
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
        </CollapsibleContent>
      </li>
    </Collapsible>
  )
}
