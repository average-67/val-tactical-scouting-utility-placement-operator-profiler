import { useHistory, useReplay, VetoAction, VetoWho } from '@/api/generated'
import type { ReplayOut, ReplayStep } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Note } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { AgentName, MapName, PlayerName, TeamName } from '@/components/shared/names'
import { Skeleton } from '@/components/ui/skeleton'
import { type FirstAgent, firstAgents, firstMapPicks } from '@/lib/stats/first-times'
import { ok } from '@/lib/query/api'
import { mapTitle } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import type { MatchPartProps } from './part'

// why a step has no call: none of the maps still open has a count
const NO_CALL: Record<VetoAction, string> = {
  ban: 'No open map they had banned first',
  pick: 'No open map they had picked',
  decider: 'No open map left over before',
}

type StepProps = { s: ReplayStep; team: string; first: boolean }

function Step({ s, team, first }: StepProps) {
  const missed = s.hit === false
  return (
    <li className="grid grid-cols-[7rem_1fr_auto] items-start gap-3 py-2">
      <span className="text-label text-muted-foreground">
        {s.kind === VetoAction.decider ? (
          'Decider'
        ) : (
          <>
            <TeamName slug={team} /> {s.kind}
          </>
        )}
      </span>
      <span className="min-w-0">
        {s.shown.length > 0 ? (
          <span className="flex flex-wrap items-center gap-2">
            {s.shown.map((m) => (
              <span key={m} className="flex min-w-0 items-center gap-2">
                <MapImage map={m} width={44} height={22} />
                <MapName map={m} />
              </span>
            ))}
          </span>
        ) : (
          <span className="text-muted-foreground">{NO_CALL[s.kind]}</span>
        )}
        <span className="mt-1 flex flex-wrap items-center gap-2 text-label text-muted-foreground">
          <span>
            It was{' '}
            {s.played.map((m, i) => (
              <span key={m}>
                {i > 0 && ', '}
                {s.shown.includes(m) ? mapTitle(m) : <MapName map={m} />}
              </span>
            ))}
          </span>
          {first && (
            <>
              <MapImage
                map={s.played[0]}
                width={44}
                height={22}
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
              <PlayerName name={f.player} />, first <AgentName name={f.agent} map={f.map} />
            </span>
            <span className="block text-label text-muted-foreground">
              on <MapName map={f.map} />, after {f.before} maps here
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}

type StepsProps = { r: ReplayOut; team: string }

function Steps({ r, team }: StepsProps) {
  // a first time counts every game here, not only the page's window
  const all = ok(useHistory(team, { window: 'all' }).data)?.matches ?? []
  const maps = firstMapPicks(all, r.key)
  const opponent = <TeamName slug={r.opponent} />
  return (
    <div>
      <p className="font-medium">
        {r.hit.total === 0 ? (
          <>Their history named no map against {opponent}.</>
        ) : (
          <>
            Their history named {r.hit.count} of {unitCount(r.hit.total)} right against {opponent}.
          </>
        )}
      </p>
      <ol data-testid="replay-steps" className="mt-2 divide-y divide-border">
        {r.steps.map((s) => (
          <Step
            key={s.step}
            s={s}
            first={
              s.who === VetoWho.team && s.kind === VetoAction.pick && maps.includes(s.played[0])
            }
            team={s.who === VetoWho.team ? team : r.opponent}
          />
        ))}
      </ol>
      <FirstAgents rows={firstAgents(all, r.key)} />
    </div>
  )
}

type ReplayedProps = { match: string; team: string }

function Replayed({ match, team }: ReplayedProps) {
  const one = useReplay(team, match)
  const replay = ok(one.data)
  if (one.isPending) return <Skeleton role="status" className="h-24" aria-label="Loading" />
  if (!replay || !('steps' in replay)) return <FailedNote res={one.data} />
  return <Steps r={replay} team={team} />
}

export function OurCalls({ s, team }: MatchPartProps) {
  if (!s.replay) return <Note>We made no call for this match, so there is nothing to check.</Note>
  return <Replayed match={s.key} team={team} />
}
