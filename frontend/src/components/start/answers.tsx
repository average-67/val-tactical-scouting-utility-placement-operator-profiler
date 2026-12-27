import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useMapsOperator, useOperator, useOverview, useSpots, Side } from '@/api/generated'
import type { Spot } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { noMapWhy } from '@/components/start/no-map'
import { heatCells } from '@/lib/map/heat'
import { HeatMap } from '@/components/map/heat-map'
import { MapView } from '@/components/map/map-view'
import type { MapPoint } from '@/components/map/map-view'
import { mapWithMost } from '@/lib/stats/totals'
import { Share } from '@/components/shared/share'
import { Skeleton } from '@/components/ui/skeleton'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { abilityTitle, cellToUv, cells } from '@/lib/map/layer'
import { isSmall, solid } from '@/lib/stats/shapes'
import { gamesLine, shareTip, tip } from '@/lib/stats/tip'
import { roleOf } from '@/lib/game/val-assets'
import { errorOf, ok } from '@/lib/query/api'
import { useGap } from './start-blocks'

const failed = (r: { status: number } | undefined) => !!r && r.status !== 200 && r.status !== 404

const REFUSAL: Record<string, string> = {
  no_games_in_window: 'no games for this filter',
}
const refusal = (r: { status: number; data: unknown } | undefined) =>
  r?.status === 404 ? REFUSAL[errorOf(r)?.code ?? ''] : undefined
type BrokeProps = { isError: boolean; data?: { status: number } }

const broke = (q: BrokeProps) => q.isError || failed(q.data)

const OPEN =
  'mt-4 inline-block press rounded-md bg-raised px-3 py-1.5 text-label font-medium hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring'

type NoMap = { waiting: boolean; why: string }

type AnswersProps = { window?: string }

export function Answers({ window: shown }: AnswersProps = {}) {
  const team = useRouteTeam() ?? ''
  const { window: asked, map: mapParam, side } = usePageSearch()
  const window = asked ?? shown
  const overview = useOverview(team, { window })
  const op = useOperator(team, { window })
  const o = ok(op.data)
  const heldMap =
    mapParam ??
    mapWithMost(o?.by_map, (m) => m.hold.count) ??
    mapWithMost(ok(overview.data)?.maps, (m) => m.rounds.total)
  const why = mapParam ? '' : ', their most played Operator map'
  const noMap: NoMap = {
    waiting: !heldMap && overview.isPending,
    why: noMapWhy(overview),
  }
  return (
    <div className="mt-(--g) grid gap-(--g) lg:grid-cols-2">
      <div data-attn="utility-answer" className="min-w-0 [&>section]:h-full">
        <UtilityAnswer
          key={mapParam}
          team={team}
          window={window}
          map={heldMap}
          why={why}
          side={side}
          noMap={noMap}
        />
      </div>
      <div data-attn="operator-answer" className="min-w-0 [&>section]:h-full">
        <OperatorAnswer
          key={mapParam}
          team={team}
          window={window}
          map={heldMap}
          why={why}
          side={side}
          noMap={noMap}
        />
      </div>
    </div>
  )
}

type UtilityAnswerProps = {
  team: string
  window?: string
  map?: string
  why: string
  side?: Spot['side']
  noMap: NoMap
}

function UtilityAnswer({ team, window, map, why, side, noMap }: UtilityAnswerProps) {
  const q = useSpots(team, { map: map ?? '', window }, { query: { enabled: !!team && !!map } })
  const d = ok(q.data)
  const [hover, setHover] = useState<string>()
  const id = (s: Spot) => String(d?.spots.indexOf(s))
  const rows = (d?.spots ?? []).filter((s) => !side || s.side === side)
  const solids = rows.filter((s) => solid(s.rounds))
  const pool = (f: (s: Spot) => boolean) =>
    solids
      .filter(f)
      .sort((a, b) => b.rounds.count / b.rounds.total - a.rounds.count / a.rounds.total)
  const lead = pool((s) => roleOf(s.agent) === 'sentinel')[0] ?? pool(() => true)[0]
  const top = [...rows]
    .sort((a, b) => b.rounds.count / (b.rounds.total || 1) - a.rounds.count / (a.rounds.total || 1))
    .slice(0, 10)
  const marks = [
    ...new Map(
      (lead && !top.includes(lead) ? [lead, ...top] : top).map((s) => [id(s), s]),
    ).values(),
  ]
  const points: MapPoint[] = marks.map((s) => ({
    id: id(s),
    ...cellToUv(s.cell, d?.grid),
    weight: s.rounds.count,
    side: s.side,
    agent: capitalise(s.agent),
    ability: s.ability,
    tag: s.owner ?? s.players[0],
    label: abilityTitle(s.ability),
    rate: s.rounds,
    ring: lead && id(s) === id(lead),
  }))
  const waiting = map ? q.isPending : noMap.waiting
  const empty = !waiting && (!lead || !map)
  const on = `${map ? mapTitle(map) : 'any map'}${side ? ` on ${sideWord(side)}` : ''}`
  const reason = !map
    ? noMap.why
    : broke(q)
      ? `Their utility spots on ${on} could not load. Try again in a moment.`
      : refusal(q.data)
        ? `Their utility spots on ${on}: ${refusal(q.data)}.`
        : rows.length > 0 && solids.length === 0
          ? `${rows.length} ${rows.length === 1 ? 'spot' : 'spots'} on ${on}, none with 8 or more rounds: too few to show.`
          : `No spot on ${on} in this window.`
  useGap('utility-answer', empty ? { title: 'Where their utility goes', reason } : undefined)
  if (empty) return null
  return (
    <Block
      mark="smoke"
      title={`Where does their utility go${map ? ` on ${mapTitle(map)}` : ''}?`}
      sub={
        map
          ? `On ${mapTitle(map)}${why}${side ? `, ${sideWord(side)} only` : ''}: spots where the caster stood within 3.5 m in 3 or more rounds.`
          : 'Their most played map is picked for you.'
      }
      lead="Bigger mark: more rounds. Point at one for its count."
    >
      {!lead || !map ? (
        <Skeleton className="aspect-square w-full" />
      ) : (
        <>
          <p className="text-section leading-snug font-semibold">
            {capitalise(lead.agent)}'s {abilityTitle(lead.ability).toLowerCase()}
            {lead.callout && ` at ${lead.callout}`}, on {sideWord(lead.side)}
          </p>
          <p
            data-tip={shareTip(
              `${capitalise(lead.agent)}'s ${abilityTitle(lead.ability).toLowerCase()}`,
              lead.rounds,
              lead.league,
              'rounds',
            )}
            className="mt-1 mb-4 w-fit text-muted-foreground"
          >
            <Share share={lead.rounds} unit="rounds" percent />, league{' '}
            <Share share={lead.league} unit="rounds" percent />
          </p>
          <MapView
            map={map}
            points={points}
            unit="rounds"
            hover={hover}
            onHover={setHover}
            max={Math.max(1, ...rows.map((s) => s.rounds.count))}
          />
          <Link
            to="/teams/$team/utility"
            params={{ team }}
            search={{ window, map, side }}
            className={OPEN}
          >
            All their utility
          </Link>
        </>
      )}
    </Block>
  )
}

type OperatorAnswerProps = {
  team: string
  window?: string
  map?: string
  why: string
  side?: Side
  noMap: NoMap
}

function OperatorAnswer({ team, window, map, why, side, noMap }: OperatorAnswerProps) {
  const q = useMapsOperator(
    team,
    { map: map ?? '', window },
    { query: { enabled: !!team && !!map } },
  )
  const t = ok(q.data)
  const [hover, setHover] = useState<string>()
  const all = t ? cells(t.layer).filter((c) => !side || c.side === side) : []
  const [w0, w1] = [
    t?.windows.find((w) => w.start_s === 0),
    t?.windows.find((w) => w.start_s === 20),
  ]
  const waiting = map ? q.isPending : noMap.waiting
  const empty = !waiting && (!t || !map || !w0 || !w1 || all.length === 0)
  const reason = !map
    ? noMap.why
    : broke(q)
      ? `Their Operator positions on ${mapTitle(map)} could not load. Try again in a moment.`
      : refusal(q.data)
        ? `Their Operator positions on ${mapTitle(map)}: ${refusal(q.data)}.`
        : `No Operator positions on ${mapTitle(map)} in this window.`
  const thin = !!w0 && !!w1 && [w0.rate, w1.rate].some(isSmall)
  useGap('operator-answer', empty ? { title: 'How the Operator player holds', reason } : undefined)
  if (empty) return null
  return (
    <Block
      mark="scope"
      title={`How do they hold the Operator${map ? ` on ${mapTitle(map)}` : ''}?`}
      sub={
        map
          ? `On ${mapTitle(map)}${why}: holder positions in the first 100 s of the round${side ? `. The map shows ${sideWord(side)} only` : ''}. The timing counts defence rounds only.`
          : 'Their most played map is picked for you.'
      }
      lead="Stronger colour: they stand there longer."
    >
      {!t || !map || !w0 || !w1 ? (
        <Skeleton className="aspect-square w-full" />
      ) : (
        <>
          <p className="text-section leading-snug font-semibold">
            {thin
              ? `Too few defence rounds with an Operator to say how they hold it`
              : `Early in the round their Operator ${2 * w0.rate.count > w0.rate.total ? 'stands forward' : 'stays back'}`}
          </p>
          <p
            data-tip={tip(
              'Forward on defence with the Operator',
              `Before 20 s: ${gamesLine(w0.rate, 'rounds')}`,
              `From 20 to 40 s: ${gamesLine(w1.rate, 'rounds')}`,
            )}
            className="mt-1 mb-4 text-muted-foreground"
          >
            {thin ? 'So far forward' : 'Forward'} in{' '}
            <Share share={w0.rate} unit="defence rounds" percent /> before 20 s,{' '}
            <Share share={w1.rate} unit="defence rounds" percent /> from 20 to 40 s
          </p>
          <HeatMap
            map={map}
            cells={heatCells(all)}
            unit="seconds"
            active={hover}
            onHover={setHover}
          />
          <Link
            to="/teams/$team/operator"
            params={{ team }}
            search={{ window, map, side }}
            className={OPEN}
          >
            All their weapons
          </Link>
        </>
      )}
    </Block>
  )
}
