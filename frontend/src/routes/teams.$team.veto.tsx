import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useVeto, useVetoPlan } from '@/api/generated'
import type { Rate, VetoMap, VetoOut, VetoPlanOut, VetoStep, VetoVerdict } from '@/api/generated'
import { Block, Grid2, KpiStrip, Note, Verdict } from '@/components/shared/layout'
import { useTop } from '@/hooks/use-top'
import { Hint } from '@/components/shared/hint'
import type { Line } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { useTeamList } from '@/hooks/use-teams'
import { RateText } from '@/components/shared/rate'
import { PageHead, scopeOf, Status } from '@/components/page-head/page-head'
import { OpponentField } from '@/components/teams/team-picker'
import { type OffReason, useYourTeamOff } from '@/hooks/page-scope'
import { HeatCell, HeatCellLegend, Kpi } from '@/components/shared/viz'
import { mapTitle } from '@/lib/text/format'
import { windowLabel } from '@/lib/nav/window'
import { live, percent, solid } from '@/lib/stats/rate'
import { cn } from '@/lib/utils'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/veto')({
  validateSearch: pageSearch('window', 'vs'),
  component: Veto,
})

function Veto() {
  const { team } = Route.useParams()
  const { vs: opponent, window: asked } = Route.useSearch()
  const { off } = useYourTeamOff()
  const veto = useVeto(team, { window: asked })
  const plan = useVetoPlan(
    team,
    { opponent: opponent ?? '', window: asked },
    { query: { enabled: !!team && !!opponent } },
  )
  const v = ok(veto.data)
  const p = ok(plan.data)
  return (
    <>
      <PageHead
        art={false}
        scope={scopeOf(veto.data)}
        filters={['vs']}
        labels={{ vs: 'Your team' }}
        yours={!!asked}
      />
      <Status pending={veto.isPending} res={veto.data} />
      {v && (
        <Body
          v={v}
          p={p}
          planPending={!!opponent && plan.isPending}
          planFailed={!!opponent && !!plan.data && plan.data.status !== 200}
          opponent={opponent}
          team={team}
          off={asked ? off : undefined}
        />
      )}
    </>
  )
}

const VERDICT: Record<VetoVerdict, string> = {
  habit: 'Habit, meta window',
  history: 'From past vetoes',
  too_few: 'Too few vetoes to say',
  no_data: 'No veto on record',
}

const often = (r: Rate) => (percent(r) >= 50 ? 'Usually' : 'Most often')

const top = (maps: VetoMap[], f: (m: VetoMap) => Rate, min = 2) =>
  [...maps]
    .filter((m) => solid(f(m)) && f(m).x >= min)
    .sort((a, b) => f(b).x - f(a).x || percent(f(b)) - percent(f(a)))[0]

function Body({
  v,
  p,
  planPending,
  planFailed,
  opponent,
  team,
  off,
}: {
  v: VetoOut
  p?: VetoPlanOut
  planPending: boolean
  planFailed: boolean
  opponent?: string
  team: string
  off?: OffReason
}) {
  const ban = top(v.maps, (m) => m.first_bans)
  const anyBan = top(v.maps, (m) => m.bans)
  const pick = top(v.maps, (m) => m.picks)
  const decider = top(v.maps, (m) => m.decider)
  const lines: Line[] = []
  if (ban)
    lines.push({
      lead: `${often(ban.first_bans)} bans ${mapTitle(ban.map)} first.`,
      rest: (
        <>
          First ban in <RateText rate={ban.first_bans} />.
        </>
      ),
    })
  if (pick)
    lines.push({
      lead: `${often(pick.picks)} picks ${mapTitle(pick.map)}.`,
      rest: (
        <>
          Picked in <RateText rate={pick.picks} />.
        </>
      ),
    })
  for (const a of v.after.filter((a) => solid(a.rate)).slice(0, 3 - lines.length))
    lines.push({
      lead: `With ${mapTitle(a.gone)} gone, picks ${mapTitle(a.then)}.`,
      rest: <RateText rate={a.rate} />,
    })
  const after = useTop(
    v.after.filter((a) => live(a.rate)),
    10,
  )
  const focus = ban ?? pick ?? anyBan
  return (
    <>
      <Verdict
        lines={lines}
        empty="No first ban or pick repeated in two series or more."
        image={
          focus && (
            <MapImage
              map={focus.map}
              width={400}
              height={88}
              className="h-full w-full rounded-none bg-transparent"
            />
          )
        }
      />
      <KpiStrip>
        {ban && <Kpi label={`First ban: ${mapTitle(ban.map)}`} rate={ban.first_bans} />}
        {anyBan && <Kpi label={`Banned at all: ${mapTitle(anyBan.map)}`} rate={anyBan.bans} />}
        {pick && <Kpi label={`Picked: ${mapTitle(pick.map)}`} rate={pick.picks} />}
        {decider && <Kpi label={`Decider: ${mapTitle(decider.map)}`} rate={decider.decider} />}
      </KpiStrip>
      <Grid2>
        <Block
          title="Which maps do they ban and pick?"
          sub="Share of the series where the map was in the veto. A dash means too few series to publish, or none"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] border-separate border-spacing-0">
              <thead>
                <tr className="text-left text-label text-muted-foreground">
                  <th className="py-1.5 font-medium">Map</th>
                  {['Banned', 'First ban', 'Picked', 'Decider'].map((h) => (
                    <th key={h} className="py-1.5 text-center font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {v.maps.map((m) => (
                  <tr key={m.map}>
                    <td className="pr-2">
                      <span className="flex items-center gap-2">
                        <MapImage map={m.map} width={44} height={20} />
                        {mapTitle(m.map)}
                      </span>
                    </td>
                    {[m.bans, m.first_bans, m.picks, m.decider].map((r, i) => (
                      <HeatCell key={i} rate={r} />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <HeatCellLegend />
        </Block>
        <Block
          title="What order does the veto take?"
          sub={
            opponent
              ? 'Best of three, the scouted team bans first. Built from what each team did before.'
              : 'Best of three, the scouted team bans first. Pick your team to build the order.'
          }
        >
          {!opponent && <OpponentField off={off} />}
          {planPending && (
            <div
              role="status"
              className="h-24 animate-pulse rounded-lg bg-track"
              aria-label="Loading"
            />
          )}
          {planFailed && <Note>Could not build an order for this pair.</Note>}
          {p && opponent && <Plan p={p} opponent={opponent} team={team} />}
        </Block>
      </Grid2>
      <section className="mt-4 overflow-x-auto rounded-lg border border-border bg-card shadow-1 p-5">
        <div className="flex items-start gap-1.5">
          <h2 className="text-base font-bold">What do they pick when a map is gone?</h2>
          <Hint label="What do they pick when a map is gone?">
            Their next pick after a map leaves the pool; small samples are dimmed
          </Hint>
        </div>
        {after.rows.length === 0 ? (
          <p className="mt-3 text-muted-foreground">No repeated follow-up choice in this window.</p>
        ) : (
          <table className="mt-3 w-full min-w-[420px] border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">When this map is gone</th>
                <th className="py-1.5 font-medium">They pick</th>
                <th className="py-1.5 text-right font-medium">Series</th>
              </tr>
            </thead>
            <tbody>
              {after.rows.map((a) => (
                <tr key={`${a.gone}${a.then}`} className="row-live h-9 border-b border-border">
                  <td>
                    <span className="flex items-center gap-2.5">
                      <MapImage map={a.gone} />
                      {mapTitle(a.gone)}
                    </span>
                  </td>
                  <td>
                    <span className="flex items-center gap-2.5">
                      <MapImage map={a.then} />
                      {mapTitle(a.then)}
                    </span>
                  </td>
                  <td className="text-right">
                    <RateText rate={a.rate} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {after.toggle}
      </section>
    </>
  )
}

function Plan({ p, team, opponent }: { p: VetoPlanOut; team: string; opponent: string }) {
  const { name } = useTeamList()
  const windows = (
    <p data-testid="veto-windows" className="mb-3 text-label text-muted-foreground">
      Each team is measured in its own window: {name(team)}, {windowLabel(p.team_window)};{' '}
      {name(opponent)}, {windowLabel(p.opponent_window)}.
    </p>
  )
  if (p.order.length === 0)
    return (
      <>
        {windows}
        <Note>Neither team has enough recorded vetoes to suggest an order.</Note>
      </>
    )
  return (
    <>
      {windows}
      <ol className="space-y-2">
        {p.order.map((s) => (
          <Step
            key={s.step}
            s={s}
            who={
              s.who === 'team' ? name(team) : s.who === 'opponent' ? name(opponent) : 'Left over'
            }
          />
        ))}
      </ol>
      <p className="mt-4 border-t border-border pt-3 text-label text-faint">
        First ban of {name(team)}: {VERDICT[p.team_verdict].toLowerCase()}, first ban of{' '}
        {name(opponent)}: {VERDICT[p.opponent_verdict].toLowerCase()}
      </p>
    </>
  )
}

function Step({ s, who }: { s: VetoStep; who: string }) {
  const ban = s.action === 'ban'
  return (
    <li className="grid grid-cols-[1.5rem_minmax(0,5.5rem)_6rem_1fr] items-center gap-3 max-sm:grid-cols-[1.5rem_5rem_1fr]">
      <span className="xn text-faint">{s.step}</span>
      <span className="min-w-0">
        <span className="block truncate text-label text-muted-foreground">{who}</span>
        <span className="text-caption text-faint">
          {s.action === 'decider' ? 'Decider' : ban ? 'Ban' : 'Pick'}
        </span>
      </span>
      {s.map ? (
        <>
          <MapImage
            map={s.map}
            width={96}
            height={42}
            className={cn('max-sm:hidden', ban && 'opacity-45 grayscale')}
          />
          <span className="min-w-0">
            <span className={cn('block font-medium', ban && 'text-muted-foreground line-through')}>
              {mapTitle(s.map)}
            </span>
            <span className="text-caption text-faint">{VERDICT[s.verdict]}</span>
            {s.rate && (
              <span className="ml-2">
                <RateText rate={s.rate} />
              </span>
            )}
          </span>
        </>
      ) : (
        <span className="col-span-2 text-muted-foreground">No clear map</span>
      )}
    </li>
  )
}
