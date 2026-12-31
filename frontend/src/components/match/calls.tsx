import {
  type HistorySeries,
  type ReplayOut,
  type ReplayStep,
  useHistory,
  useReplay,
  VetoAction,
  VetoWho,
} from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { AgentCalls } from '@/components/forecast/call-agents'
import { Mark } from '@/components/forecast/outcome'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { BarList } from '@/components/shared/charts/bars'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { GoPicture } from '@/components/shared/layout/go'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { Block, Note, SubHead } from '@/components/shared/layout/block'
import { MapImage } from '@/components/shared/pictures/map-image'
import { AgentName, MapName, PlayerName } from '@/components/shared/layout/names'
import { Ring } from '@/components/shared/charts/ring'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'
import { useLinks } from '@/hooks/address/use-links'
import { useTeamList } from '@/hooks/data/use-teams'
import { earlier } from '@/lib/forecast/earlier'
import { MISS, missOf, missReasons } from '@/lib/forecast/miss'
import { ok } from '@/lib/query/api'
import { firstAgents } from '@/lib/stats/first-times'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'
import type { MatchPartProps } from './part'

const UNIT = 'steps of the veto'

const TOOK: Record<VetoAction, (who: string) => string> = {
  ban: (who) => `${who} banned first`,
  pick: (who) => `${who} picked`,
  decider: () => 'Decider',
}

type StepProps = { s: ReplayStep; who: string; why?: string }

function Step({ s, who, why }: StepProps) {
  const links = useLinks()
  return (
    <li className="grid items-center gap-x-6 gap-y-3 py-3 @lg:grid-cols-[minmax(0,1fr)_auto]">
      <span className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-3">
        <MapImage
          map={s.played[0]}
          width={72}
          height={48}
          className={cn('rounded-md', s.kind === VetoAction.ban && 'grayscale')}
        />
        <span className="min-w-0">
          <span className="block text-label text-muted-foreground">{TOOK[s.kind](who)}</span>
          <span className="flex items-center gap-1 font-medium">
            {s.hit !== null && <Mark right={s.hit} />}
            {s.played.map((m) => (
              <MapName key={m} map={m} />
            ))}
          </span>
          {why && <span className="block text-label text-pretty text-muted-foreground">{why}</span>}
        </span>
      </span>
      {s.shown.length > 0 ? (
        <ol aria-label="Our names" className="flex gap-2">
          {s.shown.map((m) => {
            const taken = s.played.includes(m)
            return (
              <li key={m} className="w-20 text-center text-caption">
                <GoPicture go={taken ? undefined : links.map(m)} label={mapTitle(m)}>
                  <MapImage
                    map={m}
                    width={72}
                    height={36}
                    className={cn(
                      'rounded-md',
                      taken && 'outline-2',
                      taken && (s.hit ? 'outline-positive' : 'outline-foreground'),
                    )}
                  />
                </GoPicture>
                <span className={cn('mt-0.5 block', !taken && 'text-muted-foreground')}>
                  {mapTitle(m)}
                </span>
              </li>
            )
          })}
        </ol>
      ) : (
        <Note>No list for this step</Note>
      )}
    </li>
  )
}

type FirstAgentsProps = { matches: HistorySeries[]; match: string }

function FirstAgents({ matches, match }: FirstAgentsProps) {
  const rows = firstAgents(matches, match)
  if (rows.length === 0) return null
  return (
    <section className="mt-4">
      <SubHead>Agents played for the first time</SubHead>
      <ul className="flex flex-wrap gap-x-6 gap-y-3">
        {rows.map((f) => (
          <li key={f.map + f.player} className="flex items-center gap-2.5">
            <AgentIcon name={f.agent} size={32} className="rounded-md" />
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
    </section>
  )
}

type CalledProps = { rings: ReactNode; more?: ReactNode; tests: ReactNode; children: ReactNode }

const Called = ({ rings, more, tests, children }: CalledProps) => (
  <div className="@container">
    <div className="grid items-start gap-x-10 gap-y-6 @4xl:grid-cols-[16rem_minmax(0,1fr)]">
      <div className="grid gap-5">
        <div className="grid grid-cols-2 justify-items-center gap-3 [&>:only-child]:col-span-2">
          {rings}
        </div>
        {more}
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-label text-muted-foreground">{tests}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  </div>
)

type CallsProps = { r: ReplayOut; team: string; opponent: string }

function Calls({ r, team, opponent }: CallsProps) {
  const { name, options } = useTeamList()
  const { row } = useAccuracyRows()
  const known = options.some((t) => t.slug === opponent)
  const mine = ok(useHistory(team, { window: 'all' }).data)?.matches ?? []
  const theirs =
    ok(useHistory(opponent, { window: 'all' }, { query: { enabled: known } }).data)?.matches ?? []
  const of = (s: ReplayStep) => (s.who === VetoWho.opponent ? theirs : mine)
  const nameOf = (who: VetoWho) => name(who === VetoWho.opponent ? opponent : team)
  const named = r.steps.filter((s) => s.shown.length > 0)
  const misses = r.steps.flatMap((s) => missOf(s, of(s), r.key) ?? [])
  const maps = r.maps ?? []
  const agents = maps.flatMap((m) => m.agents)
  const reasons = missReasons
    .map((reason) => ({
      key: reason,
      label: MISS[reason],
      share: { count: misses.filter((m) => m === reason).length, total: misses.length },
    }))
    .filter((x) => x.share.count > 0)
  return (
    <Bento page="match-calls">
      {r.steps.length > 0 && (
        <Tile id="steps" span={12}>
          <Block
            mark="ban"
            title="What did we say before each step?"
            lead="What was taken, and the three maps we named before it."
            sub="A frame marks the map that was taken, a green one that it was our first name. Each call was made from earlier series and what was already taken. The marks open its test on series it never saw."
          >
            <Called
              rings={
                named.length > 0 && (
                  <>
                    <Ring share={r.hit} label="First name" unit={UNIT} />
                    <Ring
                      share={{
                        count: named.filter((s) => s.shown.some((m) => s.played.includes(m)))
                          .length,
                        total: named.length,
                      }}
                      label="Three names"
                      unit={UNIT}
                    />
                  </>
                )
              }
              more={
                reasons.length > 0 && (
                  <section>
                    <SubHead>Why did we miss the others?</SubHead>
                    <BarList items={reasons} unit="misses" stacked />
                  </section>
                )
              }
              tests={
                named.length > 0 && (
                  <>
                    <HoldsUp row={row('veto_first_ban')} unit="first bans" label="First bans" />
                    <HoldsUp row={row('veto_pick')} unit="picks" label="Picks" />
                    <HoldsUp row={row('veto_decider')} unit="deciders" label="Decider" />
                  </>
                )
              }
            >
              <ol data-testid="replay-steps" className="@container divide-y divide-border">
                {r.steps.map((s) => (
                  <Step
                    key={s.step}
                    s={s}
                    who={nameOf(s.who)}
                    why={earlier(of(s), r.key, s, nameOf(s.who))}
                  />
                ))}
              </ol>
            </Called>
            {maps.length === 0 && <FirstAgents matches={mine} match={r.key} />}
          </Block>
        </Tile>
      )}
      {maps.length > 0 && (
        <Tile id="agents" span={12}>
          <Block
            mark="crosshair"
            title="Which agents did we call?"
            lead="What each player took, and what we had said."
            sub="Our call is the five of their last time on the map, less what the players before had already taken. Maps they had not played before are left out."
          >
            <Called
              rings={
                agents.length > 0 && (
                  <Ring
                    share={{ count: agents.filter((a) => a.hit).length, total: agents.length }}
                    label="Agents"
                    unit="agents"
                  />
                )
              }
              tests={
                agents.length > 0 && (
                  <HoldsUp row={row('next_agent')} unit="agents" label="Agents" />
                )
              }
            >
              <AgentCalls maps={maps} />
            </Called>
            <FirstAgents matches={mine} match={r.key} />
          </Block>
        </Tile>
      )}
    </Bento>
  )
}

export function OurCalls({ s, team }: MatchPartProps) {
  const q = useReplay(team, s.key, { query: { enabled: s.replay } })
  if (!s.replay) return <Note>We made no call for this match, so there is nothing to check.</Note>
  if (q.isPending) return <Skeleton role="status" aria-label="Loading" className="late-in h-105" />
  const r = ok(q.data)
  return r ? <Calls r={r} team={team} opponent={s.opponent} /> : <FailedNote res={q.data} />
}
