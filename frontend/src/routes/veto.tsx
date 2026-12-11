import { createFileRoute } from '@tanstack/react-router'
import { useVeto, useVetoPlan } from '@/api/generated'
import type { VetoMap, VetoOut, VetoPlanOut, VetoStep, VetoVerdict } from '@/api/generated'
import { MapImage } from '@/components/scout/map-image'
import { OpponentSelect, useTeamNames } from '@/components/scout/opponent'
import { RateText } from '@/components/scout/rate'
import { Panel, Section } from '@/components/scout/section'
import { PageHead, Status } from '@/components/scout/shell'
import { mapTitle } from '@/lib/format'
import { solid } from '@/lib/rate'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/veto')({ component: Veto })

const err = (q: { data?: { status: number; data: unknown } }) =>
  q.data && q.data.status !== 200 ? (q.data.data as { code: string }).code : undefined

function Veto() {
  const { team, window, opponent } = Route.useSearch()
  const veto = useVeto(team, { window })
  const plan = useVetoPlan(team, { opponent: opponent ?? '', window }, { query: { enabled: !!opponent } as never })
  const v = veto.data?.status === 200 ? veto.data.data : undefined
  const p = plan.data?.status === 200 ? plan.data.data : undefined
  return (
    <>
      <PageHead>
        <OpponentSelect />
      </PageHead>
      <Status pending={veto.isPending} status={veto.data?.status} code={err(veto)} />
      {v && <Habits v={v} />}
      <Section title="Suggested veto order" sub="Best of three, our team bans first; built from what each team did before, not a forecast">
        {!opponent && <p className="text-muted-foreground">Choose an opponent to see the order.</p>}
        {opponent && plan.isPending && <div className="h-24 animate-pulse rounded-lg bg-card" aria-label="Loading" />}
        {opponent && plan.data && plan.data.status !== 200 && <p className="text-muted-foreground">Could not build an order for this pair.</p>}
        {p && <Plan p={p} opponent={opponent!} team={team} />}
      </Section>
    </>
  )
}

const VERDICT: Record<VetoVerdict, string> = {
  habit: 'Habit, meta window',
  history: 'From past vetoes',
  too_few: 'Too few vetoes to say',
  no_data: 'No veto on record',
}

function Plan({ p, team, opponent }: { p: VetoPlanOut; team: string; opponent: string }) {
  const { name } = useTeamNames()
  if (p.order.length === 0) return <p className="text-muted-foreground">Neither team has enough recorded vetoes to suggest an order.</p>
  return (
    <Panel>
      <ol className="grid grid-cols-5 gap-4">
        {p.order.map((s) => (
          <Step key={s.step} s={s} who={s.who === 'team' ? name(team) : s.who === 'opponent' ? name(opponent) : 'Left over'} />
        ))}
      </ol>
      <p className="mt-4 border-t border-border pt-3 text-label text-faint">
        First ban of {name(team)}: {VERDICT[p.team_verdict].toLowerCase()} · first ban of {name(opponent)}: {VERDICT[p.opponent_verdict].toLowerCase()}
      </p>
    </Panel>
  )
}

function Step({ s, who }: { s: VetoStep; who: string }) {
  const ban = s.action === 'ban'
  return (
    <li className="min-w-0">
      <div className="xn mb-1.5 text-faint">
        {s.step} · {s.action === 'decider' ? 'Decider' : ban ? 'Ban' : 'Pick'}
      </div>
      <div className="truncate text-label text-muted-foreground">{who}</div>
      {s.map ? (
        <>
          <MapImage map={s.map} width={140} height={64} className={cn('mt-1.5 w-full', ban && 'opacity-45 grayscale')} />
          <div className={cn('mt-1.5 font-medium', ban && 'text-muted-foreground line-through')}>{mapTitle(s.map)}</div>
          {s.rate && <RateText rate={s.rate} />}
          <div className="mt-0.5 text-caption text-faint">{VERDICT[s.verdict]}</div>
        </>
      ) : (
        <div className="mt-1.5 text-muted-foreground">No clear map</div>
      )}
    </li>
  )
}

function Habits({ v }: { v: VetoOut }) {
  // `usual` can name a first ban whose count is hidden while another map's is shown; read the first bans from the map rows.
  const topBan = [...v.maps].filter((m) => solid(m.first_bans) && m.first_bans.x >= 2).sort((a, b) => b.first_bans.x - a.first_bans.x)[0]
  const ban = topBan && { map: topBan.map, rate: topBan.first_bans }
  const pick = v.usual.find((u) => u.action === 'pick')
  const lines: { lead: string; rest: React.ReactNode }[] = []
  if (ban && solid(ban.rate)) lines.push({ lead: `Usually bans ${mapTitle(ban.map)} first.`, rest: <>First ban in <RateText rate={ban.rate} />.</> })
  if (pick && solid(pick.rate)) lines.push({ lead: `Usually picks ${mapTitle(pick.map)}.`, rest: <>Picked in <RateText rate={pick.rate} />.</> })
  for (const a of v.after.filter((a) => solid(a.rate)).slice(0, 3))
    lines.push({ lead: `With ${mapTitle(a.gone)} gone, picks ${mapTitle(a.then)}.`, rest: <RateText rate={a.rate} /> })
  return (
    <>
      <Section title="What they usually do" sub="Their own vetoes in this window; history, not a forecast">
        {lines.length === 0 ? (
          <p className="text-muted-foreground">No first ban or pick repeated in two series or more.</p>
        ) : (
          <ol className="border-t border-border">
            {lines.map((l) => (
              <li key={l.lead} className="border-b border-border py-2.5 text-muted-foreground">
                <b className="mr-1.5 font-semibold text-foreground">{l.lead}</b>
                {l.rest}
              </li>
            ))}
          </ol>
        )}
      </Section>
      <Section title="Map by map" sub="Out of the series where the map was in the veto · — hidden, too few series to publish, or none">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Map</th>
              <th className="py-1.5 text-right font-medium">Banned</th>
              <th className="py-1.5 text-right font-medium">First ban</th>
              <th className="py-1.5 text-right font-medium">Picked</th>
              <th className="py-1.5 text-right font-medium">Decider</th>
            </tr>
          </thead>
          <tbody>
            {v.maps.map((m) => (
              <Row key={m.map} m={m} />
            ))}
          </tbody>
        </table>
      </Section>
    </>
  )
}

function Row({ m }: { m: VetoMap }) {
  return (
    <tr className="h-9 border-b border-border hover:bg-accent">
      <td>
        <span className="flex items-center gap-2.5">
          <MapImage map={m.map} />
          {mapTitle(m.map)}
        </span>
      </td>
      {[m.bans, m.first_bans, m.picks, m.decider].map((r, i) => (
        <td key={i} className="text-right">
          <RateText rate={r} compact />
        </td>
      ))}
    </tr>
  )
}
