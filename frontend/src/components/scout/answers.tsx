import { PlayerFlag } from '@/components/scout/player-flag'
import { Link, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { useOperator, useOperatorTiming, useOutline, useOverview, useSpots } from '@/api/generated'
import type { OutlineOut, Spot } from '@/api/generated'
import { BarList, Block, KpiStrip, sumRate } from '@/components/scout/dash'
import { MapView } from '@/components/scout/map-view'
import type { MapPoint } from '@/components/scout/map-view'
import { useMapOrDefault } from '@/components/scout/pickers'
import { RateText } from '@/components/scout/rate'
import { useTeamNames } from '@/components/scout/pickers'
import { Kpi } from '@/components/scout/viz'
import { mapTitle } from '@/lib/format'
import { abilityTitle, cells } from '@/lib/layer'
import { percent, solid } from '@/lib/rate'
import { roleOf } from '@/lib/val-assets'
import { useGap } from './start-blocks'

const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())

/** The nearest named callout to a cell, for "at A Main". */
export function callout(o: OutlineOut | undefined, cell: number, grid: number) {
  if (!o) return undefined
  const at = (c: number, g: number) => [(c % g) / g, Math.floor(c / g) / g]
  const [x, y] = at(cell, grid)
  const best = o.callouts.map((c) => ({ name: c.name, d: Math.hypot(at(c.cell, o.callout_grid)[0] - x, at(c.cell, o.callout_grid)[1] - y) })).sort((a, b) => a.d - b.d)[0]
  return best && best.d < 0.2 ? best.name : undefined
}

const STANCE = { forward: 'forward', held_back: 'held back', none: 'no position' } as const

/** The two answers with their maps and league comparison, and the record: what the old Summary page showed, now under Start's key calls. */
export function Answers({ window: shown }: { window?: string } = {}) {
  const { team, window: asked, map: mapParam, side } = useSearch({ from: '__root__' })
  const window = asked ?? shown
  const { name } = useTeamNames()
  const overview = useOverview(team, { window })
  const ov = overview.data?.status === 200 ? overview.data.data : undefined
  const op = useOperator(team, { window })
  const o = op.data?.status === 200 ? op.data.data : undefined
  const playedMap = useMapOrDefault(team, window, mapParam)
  // One map for both answers: the one where they hold the Operator most, unless a map is chosen.
  const heldMap = mapParam ?? [...(o?.by_map ?? [])].sort((a, b) => b.hold.x - a.hold.x)[0]?.map ?? playedMap
  // With "All maps" the cards say which map they show and why.
  const why = mapParam ? '' : ', their most played Operator map'
  const sentinelTeam = name(team)
  return (
    <>
      <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
        <div data-attn="utility-answer" className="min-w-0 [&>section]:h-full">
          <UtilityAnswer team={team} window={window} map={heldMap} why={why} side={side} who={sentinelTeam} />
        </div>
        <div data-attn="operator-answer" className="min-w-0 [&>section]:h-full">
          <OperatorAnswer team={team} window={window} map={heldMap} why={why} side={side} who={sentinelTeam} holder={o?.main_holder ?? undefined} />
        </div>
      </div>
      {ov && (
        <KpiStrip>
          {ov.record && <Kpi label="Series won" rate={ov.record} />}
          <Kpi label="Maps won" rate={sumRate(ov.maps.map((m) => m.maps), 'maps')} />
          <Kpi label="Rounds won" rate={sumRate(ov.maps.map((m) => m.rounds), 'rounds')} />
          {o && <Kpi label="Rounds won with the Operator" rate={o.won_with} league={o.won_without} against="rounds without" />}
        </KpiStrip>
      )}
    </>
  )
}

function UtilityAnswer({ team, window, map, why, side, who }: { team: string; window?: string; map?: string; why: string; side?: Spot['side']; who: string }) {
  const q = useSpots(team, { map: map ?? '', window }, { query: { enabled: !!map } as never })
  const outline = useOutline(map ?? '', { query: { enabled: !!map, staleTime: Infinity } as never })
  const o = outline.data?.status === 200 ? outline.data.data : undefined
  const d = q.data?.status === 200 ? q.data.data : undefined
  const [hover, setHover] = useState<string>()
  const id = (s: Spot) => `${s.cell}${s.ability}${s.side}`
  const rows = (d?.spots ?? []).filter((s) => !side || s.side === side)
  const solids = rows.filter((s) => solid(s.rounds))
  const pool = (f: (s: Spot) => boolean) => solids.filter(f).sort((a, b) => b.rounds.x / b.rounds.n - a.rounds.x / a.rounds.n)
  // The lead: a Sentinel's habit first, then any habit, then the most repeated spot.
  const lead = pool((s) => s.habit === 'theirs' && roleOf(s.agent) === 'sentinel')[0] ?? pool((s) => s.habit === 'theirs')[0] ?? pool(() => true)[0]
  const g = d?.grid ?? 20
  const top = [...rows].sort((a, b) => b.rounds.x / (b.rounds.n || 1) - a.rounds.x / (a.rounds.n || 1)).slice(0, 10)
  // one mark per spot: the API can list a spot twice (once per caster), and the map keys marks by spot
  const marks = [...new Map((lead && !top.includes(lead) ? [lead, ...top] : top).map((s) => [id(s), s])).values()]
  const points: MapPoint[] = marks.map((s) => ({
    id: id(s),
    u: ((s.cell % g) + 0.5) / g,
    v: (Math.floor(s.cell / g) + 0.5) / g,
    weight: s.rounds.x,
    side: s.side,
    agent: title(s.agent),
    ability: s.ability,
    label: abilityTitle(s.ability),
    rate: s.rounds,
    ring: lead && id(s) === id(lead),
  }))
  const where = lead && callout(o, lead.cell, g)
  const empty = !q.isPending && (!lead || !map)
  useGap('utility-answer', empty ? { title: 'Where their utility goes', reason: `No spot repeats on ${map ? mapTitle(map) : 'any map'}${side ? ` on ${side === 'attacker' ? 'attack' : 'defence'}` : ''} in this window.` } : undefined)
  if (empty) return null
  return (
    <Block title="Where does their utility go?" sub={map ? `On ${mapTitle(map)}${why}${side ? `, ${side === 'attacker' ? 'attack' : 'defence'} only` : ''}: spots where the caster stood within 3.5 m in 3 or more rounds` : ''}>
      {!lead || !map ? (
        <p className="text-section text-muted-foreground">No spot repeats on {map ? mapTitle(map) : 'this map'}{side ? ` on ${side === 'attacker' ? 'attack' : 'defence'}` : ''} in this window.</p>
      ) : (
        <>
          <p className="text-section leading-snug font-semibold">
            {who} put {title(lead.agent)}'s {abilityTitle(lead.ability).toLowerCase()} {where ? `at ${where}` : 'on the same spot'} in {percent(lead.rounds)}% of their rounds on {mapTitle(map)}, on {lead.side === 'attacker' ? 'attack' : 'defence'}.
          </p>
          <p className="mt-1 text-muted-foreground">
            <RateText rate={lead.rounds} />; league <RateText rate={lead.league} />.
          </p>
          <div className="mt-4 space-y-4">
            <MapView className="max-w-[340px]" map={map} points={points} unit="rounds" bare defaultMode="icons" hover={hover} onHover={setHover} max={Math.max(1, ...rows.map((s) => s.rounds.x))} />
            <BarList
              items={[
                { key: 'r', label: 'Rounds with it', rate: lead.rounds, ref: lead.league },
                { key: 'e', label: 'Cast before 20 s', rate: lead.early },
                { key: 't', label: 'Cast after 20 s', rate: { ...lead.early, x: lead.early.n - lead.early.x } },
              ]}
              refName="league"
            />
          </div>
          <Link to="/maps/utility" search={{ team, window, map, side }} className="mt-3 inline-block text-label text-accent-text hover:underline">Open utility</Link>
        </>
      )}
    </Block>
  )
}

function OperatorAnswer({ team, window, map, why, side, who, holder }: { team: string; window?: string; map?: string; why: string; side?: 'attacker' | 'defender'; who: string; holder?: string }) {
  const q = useOperatorTiming(team, { map: map ?? '', window }, { query: { enabled: !!map } as never })
  const t = q.data?.status === 200 ? q.data.data : undefined
  const [hover, setHover] = useState<string>()
  const all = t ? cells(t.layer).filter((c) => !side || c.side === side) : []
  const total = all.reduce((n, c) => n + c.count, 0)
  const points: MapPoint[] = all.map((c) => ({ id: `${c.u},${c.v},${c.side}`, u: c.u, v: c.v, weight: c.count, of: total, side: c.side, label: 'Operator holder' }))
  const [w0, w1] = [t?.windows.find((w) => w.start_s === 0), t?.windows.find((w) => w.start_s === 20)]
  const pct = (r?: { x: number; n: number }) => (r && r.n ? `${Math.round((100 * r.x) / r.n)}%` : '–')
  const empty = !q.isPending && (!t || !map || !w0 || !w1)
  useGap('operator-answer', empty ? { title: 'How the Operator player holds', reason: `No Operator positions ${map ? `on ${mapTitle(map)} ` : ''}in this window.` } : undefined)
  if (empty) return null
  return (
    <Block title="How does the Operator player hold?" sub={map ? `On ${mapTitle(map)}${why}: holder positions in the first 100 s of the round${side ? `. The map shows ${side === 'attacker' ? 'attack' : 'defence'} only; the timing bars count both sides` : ''}` : ''}>
      {!t || !map || !w0 || !w1 ? (
        <p className="text-section text-muted-foreground">No Operator positions {map ? `on ${mapTitle(map)} ` : ''}in this window.</p>
      ) : (
        <>
          <p className="text-section leading-snug font-semibold">
            {holder && <><PlayerFlag handle={holder} />{holder}, </>}{who}'s Operator player, holds forward in {pct(w0.rate)} of rounds between 0 and 20 s, and in {pct(w1.rate)} between 20 and 40 s, on {mapTitle(map)}.
          </p>
          <p className="mt-1 text-muted-foreground">
            0–20 s <RateText rate={w0.rate} />; 20–40 s <RateText rate={w1.rate} />.
          </p>
          <div className="mt-4 space-y-4">
            <MapView className="max-w-[340px]" map={map} points={points} unit="positions" grid={t.layer.grid} bare defaultMode="heat" hover={hover} onHover={setHover} />
            <BarList
              refName="half"
              items={t.windows.map((w) => ({
                key: String(w.start_s),
                label: w.rate.thin ? 'few rounds' : STANCE[w.stance],
                icon: <span className="w-[4.5rem] shrink-0 text-muted-foreground">{w.start_s}–{w.end_s} s</span>,
                rate: w.rate,
                ref: 50,
              }))}
            />
          </div>
          <Link to="/operator" search={{ team, window, map, side }} className="mt-3 inline-block text-label text-accent-text hover:underline">Open Operator profile</Link>
        </>
      )}
    </Block>
  )
}
