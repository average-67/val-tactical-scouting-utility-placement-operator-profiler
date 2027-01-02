import { useState } from 'react'
import {
  AccuracyKind,
  Gun,
  Side,
  useMapsOperator,
  useMapsPositions,
  useOperator,
  useSpots,
} from '@/api/generated'
import { CastLegend } from '@/components/map/cast-legend'
import { HeatMap } from '@/components/map/heat/heat-map'
import { MapView } from '@/components/map/map-view'
import { ReachLayer } from '@/components/map/reach-layer'
import { windowLayers } from '@/components/operator/operator-data'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { PlaceList } from '@/components/shared/cards/place-list'
import { BarList } from '@/components/shared/charts/bars'
import { Block } from '@/components/shared/layout/block'
import { GoLink } from '@/components/shared/layout/go'
import { CastIcon } from '@/components/shared/pictures/icons'
import { PlayerFlag } from '@/components/shared/pictures/player-flag'
import { spotId } from '@/components/spots/spots-data'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'
import { useFloor } from '@/hooks/data/use-floor'
import { useLinks } from '@/hooks/address/use-links'
import { hunts } from '@/lib/forecast/hunts'
import { heatCells, heatFaces, heatPlaces } from '@/lib/map/heat'
import { abilityTitle, cells } from '@/lib/map/layer'
import { castReach } from '@/lib/map/reach'
import { ok } from '@/lib/query/api'
import { capitalise, mapTitle } from '@/lib/text/format'

const SHOWN = 4
const FACES = 3
const ENOUGH_ROUNDS = 100
const WHOLE = 'mx-auto'

type MapPlanProps = { team: string; window: string; map?: string }

function useRecordedMap({ team, window, map, plan }: UtilityPlanProps) {
  const maps = ok(useOperator(team, { window }, { query: { enabled: !map } }).data)?.by_map ?? []
  const most = maps.toSorted((a, b) => b.hold.total - a.hold.total)[0]
  const planned = maps.find((m) => m.map === plan)
  return map ?? (planned && planned.hold.total >= ENOUGH_ROUNDS ? planned : most)?.map
}

type UtilityPlanProps = MapPlanProps & { plan?: string }

export function UtilityPlan(props: UtilityPlanProps) {
  const { team, window } = props
  const map = useRecordedMap(props)
  const [hover, setHover] = useState<string>()
  const links = useLinks(team)
  const { row } = useAccuracyRows()
  const floor = useFloor(map ?? '')
  const found = ok(useSpots(team, { map: map ?? '', window }, { query: { enabled: !!map } }).data)
  if (!map || !found) return null
  const seen = hunts(found)
  const list = [...seen.map((h) => h.spots[0]!), ...seen.flatMap((h) => h.spots.slice(1))].slice(
    0,
    SHOWN,
  )
  if (list.length === 0) return null
  const reaches = list.map((s) => castReach(spotId(s), s, { floor, ...found }))
  return (
    <Block
      mark="smoke"
      title={`Defence utility on ${mapTitle(map)}`}
      test={<HoldsUp row={row(AccuracyKind.spots_own)} />}
      lead="Where they place it again and again: traps first."
      sub="Rounds with a cast from the same spot, out of the caster's defence rounds on this map."
      aside={<GoLink go={links.ability(list[0]!.ability, map)}>All utility</GoLink>}
    >
      <MapView
        map={map}
        unit="rounds"
        className={WHOLE}
        hover={hover}
        onHover={setHover}
        under={<CastLegend reaches={reaches} />}
        layer={<ReachLayer reaches={reaches} active={hover} onHover={setHover} />}
        points={list.map((s, i) => ({
          id: spotId(s),
          u: reaches[i]!.u,
          v: reaches[i]!.v,
          tag: s.owner ?? s.players[0],
          weight: s.rounds.count,
          side: s.side,
          agent: capitalise(s.agent),
          ability: s.ability,
          label: `${abilityTitle(s.ability)}${s.callout ? ` at ${s.callout}` : ''}`,
          rate: s.rounds,
        }))}
      />
      <div className="mt-4">
        <PlaceList
          unit="rounds"
          map={map}
          active={hover}
          onHover={setHover}
          rows={list.map((s) => ({
            id: spotId(s),
            name: s.callout ?? 'Open ground',
            side: s.side,
            share: s.rounds,
            league: s.league,
            icon: <CastIcon agent={capitalise(s.agent)} ability={s.ability} size={40} />,
            player: s.owner ?? s.players[0],
            what: abilityTitle(s.ability),
          }))}
        />
      </div>
    </Block>
  )
}

export function OperatorPlan({ team, window, map: asked }: MapPlanProps) {
  const [hover, setHover] = useState<string>()
  const [picked, setPicked] = useState<number>()
  const links = useLinks(team)
  const { row } = useAccuracyRows()
  const held = ok(useOperator(team, { window }).data)
  const most = held?.by_map.toSorted((a, b) => b.hold.count - a.hold.count)[0]
  const map = asked ?? most?.map
  const timing = ok(
    useMapsOperator(team, { map: map ?? '', window }, { query: { enabled: !!map } }).data,
  )
  const stood = ok(
    useMapsPositions(
      team,
      { map: map ?? '', window, weapon: Gun.operator, side: Side.defender },
      { query: { enabled: !!map } },
    ).data,
  )
  const parts = timing ? windowLayers(timing) : []
  const first = parts.findIndex((p) => p.cells.length > 0)
  if (!map || !timing || !stood || first < 0) return null
  const at = picked ?? first
  const all = cells(stood.layer)
  const rows = all.filter((c) => c.window === at)
  const usual = (i: number) =>
    heatPlaces(
      map,
      all.filter((c) => c.window === i),
      1,
    )[0]?.name
  const who = held?.main_holder
  return (
    <Block
      mark="scope"
      title={`Operator on ${mapTitle(map)}`}
      test={<HoldsUp row={row(AccuracyKind.operator_timing_windows)} unit="rounds" />}
      lead="Where the holder stands on defence: brighter is longer. Press a time in the round."
      sub="The bar: rounds the holder stood forward at that time, out of the rounds with an Operator alive. The rest of the time they stayed back."
      aside={
        <GoLink go={links.gun('operator', map)}>
          {who ? (
            <>
              <PlayerFlag handle={who} />
              {who} holds it
            </>
          ) : (
            'All about it'
          )}
        </GoLink>
      }
    >
      <HeatMap
        map={map}
        cells={heatCells(rows)}
        faces={heatFaces(map, rows, FACES).map((f) => ({ ...f, weapon: Gun.operator }))}
        unit="seconds"
        className={WHOLE}
        active={hover}
        onHover={setHover}
      />
      <div className="mt-4">
        <BarList
          unit="rounds"
          hl={String(at)}
          onPick={(key) => setPicked(Number(key))}
          items={timing.windows.map((w, i) => ({
            key: String(i),
            name: `Stands forward, ${parts[i]!.label}`,
            label: `Forward, ${parts[i]!.label}`,
            share: w.rate,
            ref: timing.league[i]?.rate,
            note: usual(i) && `longest at ${usual(i)}`,
          }))}
        />
      </div>
    </Block>
  )
}
