import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useOperator, useOperatorTiming, useOutline, useOverview, useSpots } from '@/api/generated'
import type { OutlineOut, Spot } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block, KpiStrip } from '@/components/shared/layout'
import { noMapWhy } from '@/components/start/no-map'
import { publishedTotals } from '@/lib/stats/totals'
import { MapView } from '@/components/map/map-view'
import type { MapPoint } from '@/components/map/map-view'
import { useMapOrDefault } from '@/hooks/use-weapon-rounds'
import { RateText } from '@/components/shared/rate'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { Kpi } from '@/components/shared/viz'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { abilityTitle, cells } from '@/lib/map/layer'
import { percentText, solid } from '@/lib/stats/rate'
import { staleUnlessOk } from '@/lib/query/query'
import { roleOf } from '@/lib/game/val-assets'
import { errorOf, ok } from '@/lib/query/api'
import { useGap } from './start-blocks'

export function callout(o: OutlineOut | undefined, cell: number, grid: number) {
  if (!o) return undefined
  const at = (c: number, g: number) => [(c % g) / g, Math.floor(c / g) / g]
  const [x, y] = at(cell, grid)
  const best = o.callouts
    .map((c) => ({
      name: c.name,
      d: Math.hypot(at(c.cell, o.callout_grid)[0] - x, at(c.cell, o.callout_grid)[1] - y),
    }))
    .sort((a, b) => a.d - b.d)[0]
  return best && best.d < 0.2 ? best.name : undefined
}

const failed = (r: { status: number } | undefined) => !!r && r.status !== 200 && r.status !== 404

const REFUSAL: Record<string, string> = {
  no_games_in_window: 'no games for this filter',
  below_privacy_floor: 'too few games to show',
}
const refusal = (r: { status: number; data: unknown } | undefined) =>
  r?.status === 404 ? REFUSAL[errorOf(r)?.code ?? ''] : undefined
const broke = (q: { isError: boolean; data?: { status: number } }) => q.isError || failed(q.data)

type NoMap = { waiting: boolean; why: string }

const STANCE = { forward: 'forward', held_back: 'held back', none: 'no position' } as const

export function Answers({ window: shown }: { window?: string } = {}) {
  const team = useRouteTeam() ?? ''
  const { window: asked, map: mapParam, side } = usePageSearch()
  const window = asked ?? shown
  const { name } = useTeamList()
  const overview = useOverview(team, { window })
  const ov = ok(overview.data)
  const op = useOperator(team, { window })
  const o = ok(op.data)
  const playedMap = useMapOrDefault(team, window, mapParam)
  const heldMap =
    mapParam ?? [...(o?.by_map ?? [])].sort((a, b) => b.hold.x - a.hold.x)[0]?.map ?? playedMap
  const why = mapParam ? '' : ', their most played Operator map'
  const sentinelTeam = name(team)
  const noMap: NoMap = { waiting: !heldMap && overview.isPending, why: noMapWhy(overview) }
  const totals = publishedTotals(ov?.maps ?? [], ov?.scope.maps ?? 0)
  const same = !!totals.maps.note && totals.maps.note === totals.rounds.note
  return (
    <>
      <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
        <div data-attn="utility-answer" className="min-w-0 [&>section]:h-full">
          <UtilityAnswer
            team={team}
            window={window}
            map={heldMap}
            why={why}
            side={side}
            who={sentinelTeam}
            noMap={noMap}
          />
        </div>
        <div data-attn="operator-answer" className="min-w-0 [&>section]:h-full">
          <OperatorAnswer
            team={team}
            window={window}
            map={heldMap}
            why={why}
            side={side}
            who={sentinelTeam}
            noMap={noMap}
          />
        </div>
      </div>
      {ov && (
        <>
          <KpiStrip>
            {ov.record && <Kpi label="Series won" rate={ov.record} />}
            <Kpi
              label={`Maps won${totals.maps.suffix}`}
              rate={totals.maps.rate}
              note={same ? undefined : totals.maps.note}
            />
            <Kpi
              label={`Rounds won${totals.rounds.suffix}`}
              rate={totals.rounds.rate}
              note={same ? undefined : totals.rounds.note}
            />
            {o && (
              <Kpi
                label="Rounds won with the Operator"
                rate={o.won_with}
                league={o.won_without}
                baseline="rounds without"
              />
            )}
          </KpiStrip>
          {same && <p className="mt-2 text-label text-muted-foreground">{totals.maps.note}</p>}
        </>
      )}
    </>
  )
}

function UtilityAnswer({
  team,
  window,
  map,
  why,
  side,
  who,
  noMap,
}: {
  team: string
  window?: string
  map?: string
  why: string
  side?: Spot['side']
  who: string
  noMap: NoMap
}) {
  const q = useSpots(team, { map: map ?? '', window }, { query: { enabled: !!team && !!map } })
  const outline = useOutline(map ?? '', {
    query: { enabled: !!map, staleTime: staleUnlessOk(Infinity) },
  })
  const o = ok(outline.data)
  const d = ok(q.data)
  const [hover, setHover] = useState<string>()
  const id = (s: Spot) => `${s.cell}${s.ability}${s.side}`
  const rows = (d?.spots ?? []).filter((s) => !side || s.side === side)
  const solids = rows.filter((s) => solid(s.rounds))
  const pool = (f: (s: Spot) => boolean) =>
    solids.filter(f).sort((a, b) => b.rounds.x / b.rounds.n - a.rounds.x / a.rounds.n)
  const lead =
    pool((s) => s.habit === 'theirs' && roleOf(s.agent) === 'sentinel')[0] ??
    pool((s) => s.habit === 'theirs')[0] ??
    pool(() => true)[0]
  const g = d?.grid ?? 20
  const top = [...rows]
    .sort((a, b) => b.rounds.x / (b.rounds.n || 1) - a.rounds.x / (a.rounds.n || 1))
    .slice(0, 10)
  const marks = [
    ...new Map(
      (lead && !top.includes(lead) ? [lead, ...top] : top).map((s) => [id(s), s]),
    ).values(),
  ]
  const points: MapPoint[] = marks.map((s) => ({
    id: id(s),
    u: ((s.cell % g) + 0.5) / g,
    v: (Math.floor(s.cell / g) + 0.5) / g,
    weight: s.rounds.x,
    side: s.side,
    agent: capitalise(s.agent),
    ability: s.ability,
    label: abilityTitle(s.ability),
    rate: s.rounds,
    ring: lead && id(s) === id(lead),
  }))
  const where = lead && callout(o, lead.cell, g)
  const waiting = map ? q.isPending : noMap.waiting
  const empty = !waiting && (!lead || !map)
  const on = `${map ? mapTitle(map) : 'any map'}${side ? ` on ${sideWord(side)}` : ''}`
  const reason = waiting
    ? 'Loading their utility spots.'
    : !map
      ? noMap.why
      : broke(q)
        ? `Their utility spots on ${on} could not load. Try again in a moment.`
        : refusal(q.data)
          ? `Their utility spots on ${on}: ${refusal(q.data)}.`
          : rows.length > 0 && solids.length === 0
            ? `${rows.length} ${rows.length === 1 ? 'spot' : 'spots'} on ${on}, none with 8 or more rounds: too few to show.`
            : `No spot repeats on ${on} in this window.`
  useGap('utility-answer', empty ? { title: 'Where their utility goes', reason } : undefined)
  if (empty) return null
  return (
    <Block
      title="Where does their utility go?"
      sub={
        map
          ? `On ${mapTitle(map)}${why}${side ? `, ${sideWord(side)} only` : ''}: spots where the caster stood within 3.5 m in 3 or more rounds`
          : ''
      }
    >
      {!lead || !map ? (
        <p className="text-section text-muted-foreground">{reason}</p>
      ) : (
        <>
          <p className="text-section leading-snug font-semibold">
            {who} put {capitalise(lead.agent)}'s {abilityTitle(lead.ability).toLowerCase()}{' '}
            {where ? `at ${where}` : 'on the same spot'} in {percentText(lead.rounds)} of their{' '}
            {capitalise(lead.agent)} rounds on {mapTitle(map)}, on {sideWord(lead.side)}.
          </p>
          <p className="mt-1 text-muted-foreground">
            <RateText rate={lead.rounds} />; league <RateText rate={lead.league} />.
          </p>
          <div className="mt-4 space-y-4">
            <MapView
              className="max-w-[340px]"
              map={map}
              points={points}
              unit="rounds"
              bare
              defaultMode="icons"
              hover={hover}
              onHover={setHover}
              max={Math.max(1, ...rows.map((s) => s.rounds.x))}
            />
            <BarList
              items={[
                { key: 'r', label: 'Rounds with it', rate: lead.rounds, ref: lead.league },
                { key: 'e', label: 'Cast before 20 s', rate: lead.early },
                {
                  key: 't',
                  label: 'Cast after 20 s',
                  rate: {
                    ...lead.early,
                    x: lead.early.n - lead.early.x,
                    low: lead.early.high === null ? null : 1 - lead.early.high,
                    high: lead.early.low === null ? null : 1 - lead.early.low,
                  },
                },
              ]}
              refName="league"
            />
          </div>
          <Link
            to="/teams/$team/utility"
            params={{ team }}
            search={{ window, map, side }}
            className="mt-3 inline-block text-label text-accent-text hover:underline"
          >
            Open utility
          </Link>
        </>
      )}
    </Block>
  )
}

function OperatorAnswer({
  team,
  window,
  map,
  why,
  side,
  who,
  noMap,
}: {
  team: string
  window?: string
  map?: string
  why: string
  side?: 'attacker' | 'defender'
  who: string
  noMap: NoMap
}) {
  const q = useOperatorTiming(
    team,
    { map: map ?? '', window },
    { query: { enabled: !!team && !!map } },
  )
  const t = ok(q.data)
  const [hover, setHover] = useState<string>()
  const all = t ? cells(t.layer).filter((c) => !side || c.side === side) : []
  const total = all.reduce((n, c) => n + c.count, 0)
  const points: MapPoint[] = all.map((c) => ({
    id: `${c.u},${c.v},${c.side}`,
    u: c.u,
    v: c.v,
    weight: c.count,
    of: total,
    side: c.side,
    label: 'Operator holder',
  }))
  const [w0, w1] = [
    t?.windows.find((w) => w.start_s === 0),
    t?.windows.find((w) => w.start_s === 20),
  ]
  const waiting = map ? q.isPending : noMap.waiting
  const empty = !waiting && (!t || !map || !w0 || !w1)
  const reason = waiting
    ? 'Loading their Operator positions.'
    : !map
      ? noMap.why
      : broke(q)
        ? `Their Operator positions on ${mapTitle(map)} could not load. Try again in a moment.`
        : refusal(q.data)
          ? `Their Operator positions on ${mapTitle(map)}: ${refusal(q.data)}.`
          : `No Operator positions on ${mapTitle(map)} in this window.`
  const thin = !!w0 && !!w1 && [w0.rate, w1.rate].some((r) => r.thin || r.hidden || r.n === 0)
  useGap('operator-answer', empty ? { title: 'How the Operator player holds', reason } : undefined)
  if (empty) return null
  return (
    <Block
      title="How does the Operator player hold?"
      sub={
        map
          ? `On ${mapTitle(map)}${why}: holder positions in the first 100 s of the round${side ? `. The map shows ${sideWord(side)} only` : ''}. The timing counts defence rounds only`
          : ''
      }
    >
      {!t || !map || !w0 || !w1 ? (
        <p className="text-section text-muted-foreground">{reason}</p>
      ) : (
        <>
          <p className="text-section leading-snug font-semibold">
            {thin
              ? `${who}'s Operator holders have too few defence rounds on ${mapTitle(map)} to say how they hold.`
              : `${who}'s Operator holders hold forward in ${percentText(w0.rate)} of their defence rounds between 0 and 20 s, and in ${percentText(w1.rate)} between 20 and 40 s, on ${mapTitle(map)}.`}
          </p>
          <p className="mt-1 text-muted-foreground">
            0 to 20 s <RateText rate={w0.rate} />; 20 to 40 s <RateText rate={w1.rate} />.
          </p>
          <div className="mt-4 space-y-4">
            <MapView
              className="max-w-[340px]"
              map={map}
              points={points}
              unit="positions"
              grid={t.layer.grid}
              bare
              defaultMode="heat"
              hover={hover}
              onHover={setHover}
            />
            <BarList
              refName="half"
              items={t.windows.map((w) => ({
                key: String(w.start_s),
                label: w.rate.thin ? 'few rounds' : STANCE[w.stance],
                icon: (
                  <span className="w-[4.5rem] shrink-0 text-muted-foreground">
                    {w.start_s} to {w.end_s} s
                  </span>
                ),
                rate: w.rate,
                ref: 50,
              }))}
            />
          </div>
          <Link
            to="/teams/$team/operator"
            params={{ team }}
            search={{ window, map, side }}
            className="mt-3 inline-block text-label text-accent-text hover:underline"
          >
            Open Operator profile
          </Link>
        </>
      )}
    </Block>
  )
}
