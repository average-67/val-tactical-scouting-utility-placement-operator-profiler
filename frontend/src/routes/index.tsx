import { createFileRoute, Link, useSearch } from '@tanstack/react-router'
import { useMemo } from 'react'
import { useCounters, useHabits, useMapsUtility, useOperator, useOperatorTiming, useOverview, usePlayers, useReference, useSpots, useVeto } from '@/api/generated'
import { Answers } from '@/components/scout/answers'
import { AgentIcon } from '@/components/scout/agent-icon'
import { icon as counterIcon, words as counterWords } from '@/components/scout/counter-lines'
import { Verdict, sumRate } from '@/components/scout/dash'
import type { Line } from '@/components/scout/dash'
import { FeatureTile, Peek, Showcase, TileGrid } from '@/components/scout/feature-tile'
import { MapImage } from '@/components/scout/map-image'
import { MapView } from '@/components/scout/map-view'
import type { MapPoint } from '@/components/scout/map-view'
import { useMapOrDefault } from '@/components/scout/pickers'
import { PageFilters } from '@/components/scout/page-filters'
import { RateText } from '@/components/scout/rate'
import { ScoutedTeam } from '@/components/scout/team-picker'
import { PageHead, scopeOf, useChooseTeam, useTeamOptions } from '@/components/scout/shell'
import { mapTitle } from '@/lib/format'
import { abilityTitle, cells } from '@/lib/layer'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/')({ component: Start })

const ok = <T extends { status: number; data: unknown }>(r?: T) => (r?.status === 200 ? (r.data as Extract<T, { status: 200 }>['data']) : undefined)
const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())
const Note = ({ children }: { children: React.ReactNode }) => <p className="text-label text-muted-foreground">{children}</p>

/** The two answers the start page leads with, from the same hooks the Operator and Utility pages use (react-query shares the calls). */
function useAnswers() {
  const { team, window, map: mapParam } = Route.useSearch()
  const op = useOperator(team, { window })
  const o = ok(op.data)
  const played = useMapOrDefault(team, window, mapParam)
  const map = mapParam ?? [...(o?.by_map ?? [])].sort((a, b) => b.hold.x - a.hold.x)[0]?.map ?? played
  const enabled = { query: { enabled: !!map } as never }
  const timing = useOperatorTiming(team, { map: map ?? '', window }, enabled)
  const spots = useSpots(team, { map: map ?? '', window }, enabled)
  const util = useMapsUtility(team, { map: map ?? '', window }, enabled)
  const t = ok(timing.data)
  const abilities = ok(spots.data)?.abilities ?? []
  const lead = abilities.filter((r) => r.cls === 'placeable' && solid(r.rounds)).sort((a, b) => b.rounds.x - a.rounds.x)[0]
  const [w0, w1] = [t?.windows.find((w) => w.start_s === 0), t?.windows.find((w) => w.start_s === 20)]
  return { team, window, o, op, map, t, timing, spots, util, lead, w0, w1, pending: op.isPending || timing.isPending || spots.isPending }
}

const pct = (r?: { x: number; n: number }) => (r && r.n ? `${Math.round((100 * r.x) / r.n)}%` : '–')

const More = ({ to, children }: { to: React.ComponentProps<typeof Link>['to']; children: React.ReactNode }) => {
  const search = useSearch({ from: '__root__' })
  return <Link to={to} search={search as never} className="ml-2 whitespace-nowrap text-label text-accent-text hover:underline">{children}</Link>
}

function Start() {
  const { team, window } = Route.useSearch()
  const a = useAnswers()
  const ovq = useOverview(team, { window })
  const ov = ok(ovq.data)
  const lines: Line[] = []
  if (a.lead && a.map)
    lines.push({
      lead: `${title(a.lead.agent)}'s ${abilityTitle(a.lead.ability).toLowerCase()} goes down in ${percent(a.lead.rounds)}% of rounds on ${mapTitle(a.map)}.`,
      rest: <>Their utility: <RateText rate={a.lead.rounds} />{a.lead.median_t !== null && <>, usually {Math.round(a.lead.median_t)} s into the live round</>}.<More to="/maps/utility">Utility</More></>,
    })
  if (a.w0 && a.w1 && a.map)
    lines.push({
      lead: `${a.o?.main_holder ? `${a.o.main_holder} holds` : 'The Operator player holds'} forward in ${pct(a.w0.rate)} of rounds at 0 to 20 s, ${pct(a.w1.rate)} at 20 to 40 s.`,
      rest: <>0–20 s <RateText rate={a.w0.rate} />; 20–40 s <RateText rate={a.w1.rate} />.<More to="/operator">Operator</More></>,
    })
  if (ov?.record && solid(ov.record))
    lines.push({
      lead: `They won ${percent(ov.record)}% of their series.`,
      rest: <>Series won <RateText rate={ov.record} />{a.o && <>; rounds won with the Operator <RateText rate={a.o.won_with} /></>}.<More to="/overview">Maps and buys</More></>,
    })
  const choose = useChooseTeam()
  const name = useTeamOptions().find((t) => t.slug === team)?.name ?? team
  return (
    <>
      <PageHead title={`Prepare against ${name}`} scope={scopeOf(ovq.data)} />
      <ScoutedTeam onChange={choose} />
      <PageFilters keys={['map', 'side']} scope={scopeOf(ovq.data)} />
      <Verdict lines={lines} empty={a.pending ? 'Reading their rounds…' : 'No utility spot or Operator position repeats in this window.'} />
      <h2 className="mt-8 text-section font-semibold">Main tools</h2>
      <Showcase>
        <OperatorTile />
        <UtilityTile />
        <CounterTile />
        <BriefTile />
      </Showcase>
      <details className="mt-6 rounded-lg border border-border bg-card p-4">
        <summary className="cursor-pointer text-section font-semibold">More on their utility and Operator: league comparison, timing, record</summary>
        <Answers />
      </details>
      <h2 className="mt-8 text-section font-semibold">More to scout</h2>
      <TileGrid>
        <MapsTile />
        <PlayersTile />
        <HabitsTile />
        <VetoTile />
        <SpotsTile />
        <MatchupTile />
        <MethodTile />
      </TileGrid>
    </>
  )
}

function OperatorTile() {
  const a = useAnswers()
  const all = a.t ? cells(a.t.layer) : []
  const total = all.reduce((n, c) => n + c.count, 0)
  const points = useMemo<MapPoint[]>(() => all.map((c) => ({ id: `${c.u},${c.v},${c.side}`, u: c.u, v: c.v, weight: c.count, of: total, side: c.side, label: 'Operator holder' })), [a.t]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <FeatureTile to="/operator" name="Operator" line="Who holds the Operator and the other big guns, where they stand and when." lead>
      <Peek pending={a.pending} data={a.t && a.map ? { t: a.t, map: a.map } : undefined}>
        {({ t, map }) => (
          <div className="grid gap-3">
            <MapView className="max-w-[260px]" map={map} points={points} unit="positions" grid={t.layer.grid} bare mode="heat" />
            <div className="space-y-1">
              <div className="text-label text-muted-foreground">{a.o?.main_holder ?? 'The holder'} on {mapTitle(map)}, held forward</div>
              {t.windows.slice(0, 3).map((w) => (
                <div key={w.start_s} className="flex items-baseline gap-2">
                  <span className="w-16 text-muted-foreground">{w.start_s}–{w.end_s} s</span>
                  <RateText rate={w.rate} />
                </div>
              ))}
            </div>
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

function UtilityTile() {
  const a = useAnswers()
  const layer = ok(a.util.data)
  const points = useMemo<MapPoint[]>(() => (layer ? cells(layer).map((c) => ({ id: `${c.u},${c.v},${c.side}`, u: c.u, v: c.v, weight: c.count, side: c.side, label: 'Cast' })) : []), [layer])
  return (
    <FeatureTile to="/maps/utility" name="Utility" line="Where their abilities are cast from, and which come down every round." lead>
      <Peek pending={a.pending || a.util.isPending} data={layer && a.map ? { layer, map: a.map } : undefined}>
        {({ layer: l, map }) => (
          <div className="grid gap-3">
            <MapView className="max-w-[260px]" map={map} points={points} unit="casts" grid={l.grid} bare mode="heat" />
            <div className="space-y-1">
              {a.lead ? (
                <>
                  <div className="text-label text-muted-foreground">Most repeated, on {mapTitle(map)}</div>
                  <div className="font-medium">{title(a.lead.agent)}'s {abilityTitle(a.lead.ability).toLowerCase()}</div>
                  <RateText rate={a.lead.rounds} />
                </>
              ) : <Note>No placed ability repeats on this map.</Note>}
            </div>
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

function CounterTile() {
  const { team, window } = Route.useSearch()
  const q = useCounters(team, { window })
  const rows = ok(q.data)?.suggestions.slice(0, 3)
  return (
    <FeatureTile to="/counters" name="Counters" line="Their strongest habits, each with the plan against it." lead>
      <Peek pending={q.isPending} data={rows && rows.length > 0 ? rows : undefined}>
        {(list) => (
          <ul className="space-y-2.5">
            {list.map((s, i) => {
              const w = counterWords(s)
              return (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex w-11 shrink-0 justify-center">{counterIcon(s)}</span>
                  <span><span className="font-medium">{w.lead}</span> <span className="text-muted-foreground">{w.rest}</span></span>
                </li>
              )
            })}
          </ul>
        )}
      </Peek>
    </FeatureTile>
  )
}

function MapsTile() {
  const { team, window } = Route.useSearch()
  const q = useOverview(team, { window })
  const ov = ok(q.data)
  const best = ov?.maps.filter((m) => solid(m.rounds)).sort((a, b) => percent(b.rounds) - percent(a.rounds))[0]
  return (
    <FeatureTile to="/overview" name="Maps and buys" line="Which maps and buys win rounds.">
      <Peek pending={q.isPending} data={ov}>
        {(d) => (
          <>
            <div className="flex flex-wrap items-baseline gap-2"><span className="text-label text-muted-foreground">Maps won</span><RateText rate={sumRate(d.maps.map((m) => m.maps), 'maps')} /></div>
            {best && <div className="flex items-center gap-2"><MapImage map={best.map} width={44} height={20} /><span>Best: {mapTitle(best.map)}</span><RateText rate={best.rounds} compact /></div>}
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

function PlayersTile() {
  const { team, window } = Route.useSearch()
  const q = usePlayers(team, { window })
  return (
    <FeatureTile to="/players" name="Players" line="Who plays which agent.">
      <Peek pending={q.isPending} data={ok(q.data)}>
        {(p) => (
          <div className="space-y-1">
            {p.players.slice(0, 3).map((pl) => pl.agents[0] && (
              <div key={pl.name} className="flex items-center gap-2">
                <AgentIcon name={title(pl.agents[0].agent)} size={22} />
                <span className="min-w-0 flex-1 truncate">{pl.name}</span>
                <RateText rate={pl.agents[0].maps} compact />
              </div>
            ))}
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

function HabitsTile() {
  const { team, window, map } = Route.useSearch()
  const q = useHabits(team, { window, map })
  return (
    <FeatureTile to="/habits" name="Habits" line="How their play differs from the league.">
      <Peek pending={q.isPending} data={ok(q.data)}>
        {(h) => {
          const rows = h.habits.filter((x) => x.key !== 'comp')
          return (
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-kpi leading-none font-semibold">{rows.filter((x) => x.repeats).length}/{rows.length}</span>
              <span className="xn">habits repeat from game to game</span>
            </div>
          )
        }}
      </Peek>
    </FeatureTile>
  )
}

function VetoTile() {
  const { team, window } = Route.useSearch()
  const q = useVeto(team, { window })
  const ban = ok(q.data)?.maps.filter((m) => solid(m.first_bans)).sort((a, b) => b.first_bans.x - a.first_bans.x)[0]
  return (
    <FeatureTile to="/veto" name="Map veto" line="What they ban and pick first.">
      <Peek pending={q.isPending} data={ban}>
        {(m) => (
          <div className="flex items-center gap-2">
            <MapImage map={m.map} width={44} height={20} />
            <span>First ban {mapTitle(m.map)}</span>
            <RateText rate={m.first_bans} compact />
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

function SpotsTile() {
  const a = useAnswers()
  const d = ok(a.spots.data)
  return (
    <FeatureTile to="/spots" name="Spots" line="Where each ability is cast from, round after round.">
      <Peek pending={a.pending} data={d}>
        {(s) => (
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-kpi leading-none font-semibold">{s.spots.filter((x) => x.habit === 'theirs').length}/{s.spots.length}</span>
            <span className="xn">spots on {a.map ? mapTitle(a.map) : 'the map'} are their own habit</span>
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

function MatchupTile() {
  const { opponent } = Route.useSearch()
  return (
    <FeatureTile to="/matchup" name="Head to head" line="Two teams side by side on one map.">
      <Note>{opponent ? 'Open it to see both teams on the same spots.' : 'Pick the team you meet to compare the two.'}</Note>
    </FeatureTile>
  )
}

function BriefTile() {
  const a = useAnswers()
  return (
    <FeatureTile to="/report" name="Match report" line="One to three printable pages for the desk, light or dark." lead>
      <Peek pending={a.pending} data={a.lead ?? a.o}>
        {() => (
          <ul className="space-y-2">
            {a.lead && <li className="flex items-center gap-3"><AgentIcon name={title(a.lead.agent)} size={36} /><span className="min-w-0 flex-1">{title(a.lead.agent)}'s {abilityTitle(a.lead.ability).toLowerCase()}</span><RateText rate={a.lead.rounds} compact /></li>}
            {a.o?.main_holder && <li className="flex items-center gap-3"><span className="min-w-0 flex-1">{a.o.main_holder} holds the Operator</span><RateText rate={a.o.hold.defender} compact /></li>}
          </ul>
        )}
      </Peek>
      <span className="text-label font-medium text-brand-2">Edit and print</span>
    </FeatureTile>
  )
}

function MethodTile() {
  const q = useReference()
  return (
    <FeatureTile to="/accuracy" name="Accuracy" line="How far a coach can trust these lists.">
      <Peek pending={q.isPending} data={ok(q.data)}>
        {(r) => (
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-kpi leading-none font-semibold">{r.habit_notes.filter((n) => n.repeats).length}/{r.habit_notes.length}</span>
            <span className="xn">habit tests held</span>
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}
