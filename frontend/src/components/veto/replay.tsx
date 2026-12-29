import { useHistory, useReplay, VetoAction, VetoWho } from '@/api/generated'
import type { HistorySeries, ReplayOut, ReplayStep } from '@/api/generated'
import { Select } from '@/components/filters/filter-panel'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Block, Note } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { usePick } from '@/hooks/use-pick'
import { useTeamList } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'
import { stepLabel } from '@/lib/stats/veto'
import { capitalise, mapTitle } from '@/lib/text/format'
import { type FirstAgent, firstAgents, firstMapPicks } from '@/lib/stats/first-times'
import { shortDate } from '@/lib/text/history-text'
import { cn } from '@/lib/utils'
import { FailedNote } from '@/components/errors/failed-note'
import { Skeleton } from '@/components/ui/skeleton'

const SUB =
  'Each step is called from their earlier series and the real bans and picks before it, then checked against the map they took. One earlier series is enough to name a map here. A frame marks a first time: a map the team had not picked in 10 or more picks here, or an agent the player had not played for this team in 20 or more maps here.'

// why a step has no call: none of the maps still open has a count
const NO_CALL: Record<VetoAction, string> = {
  ban: 'No open map they had banned first',
  pick: 'No open map they had picked',
  decider: 'No open map left over before',
}

const loading = <Skeleton role="status" className="h-24" aria-label="Loading" />

type StepProps = { s: ReplayStep; label: string; first: boolean }

function Step({ s, label, first }: StepProps) {
  const missed = s.hit === false
  return (
    <li className="grid grid-cols-[7rem_1fr_auto] items-start gap-3 py-2">
      <span className="text-label text-muted-foreground">{label}</span>
      <span className="min-w-0">
        {s.shown.length > 0 ? (
          <span className="flex flex-wrap items-center gap-2">
            {s.shown.map((m) => (
              <span key={m} className="flex min-w-0 items-center gap-2">
                <MapImage map={m} width={44} height={20} />
                <span className="truncate">{mapTitle(m)}</span>
              </span>
            ))}
          </span>
        ) : (
          <span className="text-muted-foreground">{NO_CALL[s.kind]}</span>
        )}
        <span className="mt-1 flex flex-wrap items-center gap-2 text-label text-muted-foreground">
          It was {s.played.map(mapTitle).join(', ')}
          {first && (
            <>
              <MapImage
                map={s.played[0]}
                width={44}
                height={20}
                className="outline-2 outline-gold"
              />
              first time they picked it
            </>
          )}
        </span>
      </span>
      <span className="text-right">
        <span className={cn('block font-medium', missed && 'text-muted-foreground')}>
          {s.hit === null ? 'No call' : s.hit ? 'Right' : 'Wrong'}
        </span>
      </span>
    </li>
  )
}

type FirstAgentsProps = { rows: FirstAgent[] }

function FirstAgents({ rows }: FirstAgentsProps) {
  if (rows.length === 0) return null
  return (
    <ul
      aria-label="Agents played for the first time"
      className="flex flex-wrap gap-x-6 gap-y-3 border-t border-border pt-3"
    >
      {rows.map((f) => (
        <li key={f.map + f.player} className="flex items-center gap-2.5">
          <AgentIcon name={f.agent} size={34} className="rounded-md outline-2 outline-gold" />
          <span>
            <span className="block font-medium">
              {f.player}, first {capitalise(f.agent)}
            </span>
            <span className="block text-label text-muted-foreground">
              on {mapTitle(f.map)}, after {f.before} maps here
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}

type StepsProps = { r: ReplayOut; team: string }

function Steps({ r, team }: StepsProps) {
  const { name } = useTeamList()
  // a first time counts every game here, not only the page's window
  const all = ok(useHistory(team, { window: 'all' }).data)?.matches ?? []
  const maps = firstMapPicks(all, r.key)
  return (
    <div className="mt-4">
      <p className="font-medium">
        {r.hit.total === 0
          ? `Their history named no map against ${name(r.opponent)}.`
          : `Their history named ${r.hit.count} of ${r.hit.total} maps right against ${name(r.opponent)}.`}
      </p>
      <ol data-testid="replay-steps" className="mt-2 divide-y divide-border">
        {r.steps.map((s) => (
          <Step
            key={s.step}
            s={s}
            first={
              s.who === VetoWho.team && s.kind === VetoAction.pick && maps.includes(s.played[0])
            }
            label={stepLabel(s.kind, name(s.who === VetoWho.team ? team : r.opponent))}
          />
        ))}
      </ol>
      <FirstAgents rows={firstAgents(all, r.key)} />
    </div>
  )
}

type SeriesSelectProps = {
  matches: HistorySeries[]
  value: string
  onPick: (key: string) => void
}

function SeriesSelect({ matches, value, onPick }: SeriesSelectProps) {
  const { name } = useTeamList()
  return (
    <Select
      label="Series"
      value={value}
      required
      options={matches.map((m) => ({
        value: m.key,
        label: `${shortDate(m.date)} vs ${name(m.opponent)}`,
      }))}
      onChange={onPick}
    />
  )
}

type ReplayProps = { team: string; window?: string }

export function Replay({ team, window }: ReplayProps) {
  const { pick: picked, setPick: setPicked } = usePick('replay')
  const index = useHistory(team, { window })
  const matches = ok(index.data)
  const list = matches?.matches.filter((m) => m.replay) ?? []
  const series = (list.find((m) => m.key === picked) ?? list[0])?.key
  const one = useReplay(team, series ?? '', { query: { enabled: !!series } })
  const replay = ok(one.data)
  return (
    <Block
      mark="pin"
      title="Would their history have called a past veto?"
      lead="Pick a past series, then compare each step with our call."
      sub={SUB}
      busy={index.isPlaceholderData || one.isPlaceholderData}
    >
      {index.isPending && loading}
      {index.data && !matches && <FailedNote res={index.data} />}
      {matches && list.length === 0 && <Note>No series with a recorded veto to replay.</Note>}
      {series && <SeriesSelect matches={list} value={series} onPick={setPicked} />}
      {series && one.isPending && <div className="mt-4">{loading}</div>}
      {series && !replay && !one.isPending && (
        <div className="mt-4">
          <FailedNote res={one.data} />
        </div>
      )}
      {replay && 'steps' in replay && <Steps r={replay} team={team} />}
    </Block>
  )
}
