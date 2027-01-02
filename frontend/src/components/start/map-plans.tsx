import { useState } from 'react'
import {
  AccuracyKind,
  Gun,
  type MapHold,
  Side,
  useMapsOperator,
  useMapsPositions,
  useOperator,
  useSpots,
} from '@/api/generated'
import { type Field, FieldChip } from '@/components/filters/filter-panel'
import { CastLegend } from '@/components/map/cast-legend'
import { HeatMap } from '@/components/map/heat/heat-map'
import { MapView } from '@/components/map/map-view'
import { ReachLayer } from '@/components/map/reach-layer'
import { windowLayers } from '@/components/operator/operator-data'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { PhotoTile } from '@/components/shared/cards/photo-tile'
import { PlaceList } from '@/components/shared/cards/place-list'
import { BarList } from '@/components/shared/charts/bars'
import { Block } from '@/components/shared/layout/block'
import { GoLink } from '@/components/shared/layout/go'
import { CastIcon } from '@/components/shared/pictures/icons'
import { MapImage } from '@/components/shared/pictures/map-image'
import { PlayerFlag } from '@/components/shared/pictures/player-flag'
import { spotId } from '@/components/spots/spots-data'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'
import { useFloor } from '@/hooks/data/use-floor'
import { useLinks } from '@/hooks/address/use-links'
import { usePickMap } from '@/hooks/address/use-pick'
import { hunts } from '@/lib/forecast/hunts'
import { heatCells, heatFaces, heatPlaces } from '@/lib/map/heat'
import { abilityTitle, cells } from '@/lib/map/layer'
import { castReach } from '@/lib/map/reach'
import { ok } from '@/lib/query/api'
import { MapImageKind, mapImage } from '@/lib/game/val-assets'
import { GREY_UNDER, isSmall, percentOf, xOfN } from '@/lib/stats/shapes'
import { capitalise, mapTitle } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'

const SHOWN = 8
const FACES = 3
const PLACES = 6
const ENOUGH_ROUNDS = 100
const HELD_OFTEN = 10
const CHOICES = 4

type MapPlanProps = { team: string; window: string; map?: string; plan?: string }

function usePlanMap({ team, window, map, plan }: MapPlanProps) {
  const pick = usePickMap()
  const held = ok(useOperator(team, { window }).data)
  const maps = held?.by_map.toSorted((a, b) => b.hold.total - a.hold.total) ?? []
  const planned = maps.find((m) => m.map === plan)
  const both = [planned, ...maps].find(
    (m) => m && m.hold.total >= ENOUGH_ROUNDS && percentOf(m.hold) >= HELD_OFTEN,
  )
  const shown = map ?? (both ?? maps[0])?.map
  const field: Field = {
    key: 'map',
    label: 'Map',
    required: true,
    values: shown ? [shown] : [],
    choices: maps.map((m) => ({
      value: m.map,
      label: mapTitle(m.map),
      note: unitCount(m.hold.total, 'rounds'),
      icon: <MapImage map={m.map} width={48} height={24} />,
    })),
    onChange: (v) => pick(v.at(-1)),
  }
  return { map: shown, held, pick, controls: <FieldChip f={field} /> }
}

export function UtilityPlan(props: MapPlanProps) {
  const { team, window } = props
  const { map, controls } = usePlanMap(props)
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
      controls={controls}
    >
      <div className="map-pair">
        <MapView
          map={map}
          unit="rounds"
          hover={hover}
          onHover={setHover}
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
        <div>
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
          <CastLegend reaches={reaches} />
        </div>
      </div>
    </Block>
  )
}

type RareProps = { on: string; by: MapHold[]; pick: (map: string) => void }

function RareOperator({ on, by, pick }: RareProps) {
  const here = by.find((m) => m.map === on)?.hold
  const often = by
    .filter((m) => m.hold.count >= GREY_UNDER)
    .toSorted((a, b) => percentOf(b.hold) - percentOf(a.hold))
  return (
    <div className="fill flex flex-col">
      <p className="mb-3">
        They hardly use it on {mapTitle(on)}
        {here && `: ${xOfN(here, 'rounds')}`}.
        {often.length > 0 && ' Press a map where they do, and both maps change.'}
      </p>
      <ul className="grid grow auto-rows-[minmax(15rem,1fr)] grid-cols-2 gap-2 @3xl:grid-cols-4">
        {often.slice(0, CHOICES).map((m) => (
          <li key={m.map}>
            <PhotoTile
              art={
                <img
                  src={mapImage(m.map, MapImageKind.list)}
                  alt=""
                  className="absolute inset-0 -z-10 size-full object-cover"
                />
              }
              name={mapTitle(m.map)}
              share={m.hold}
              unit="rounds"
              bar
              onPick={() => pick(m.map)}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}

export function OperatorPlan(props: MapPlanProps) {
  const { team, window } = props
  const [hover, setHover] = useState<string>()
  const [picked, setPicked] = useState<number>()
  const links = useLinks(team)
  const { row } = useAccuracyRows()
  const { map, held, pick, controls } = usePlanMap(props)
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
  if (!map || !held || !timing || !stood) return null
  const rare = first < 0 || timing.windows.every((w) => isSmall(w.rate))
  const at = picked ?? Math.max(0, first)
  const all = cells(stood.layer)
  const rows = all.filter((c) => c.window === at)
  const usual = (i: number) =>
    heatPlaces(
      map,
      all.filter((c) => c.window === i),
      1,
    )[0]?.name
  const faces = heatFaces(map, rows, PLACES)
  const who = held.main_holder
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
      controls={controls}
    >
      {rare ? (
        <RareOperator on={map} by={held.by_map} pick={pick} />
      ) : (
        <div className="map-pair">
          <HeatMap
            map={map}
            cells={heatCells(rows)}
            faces={faces.slice(0, FACES).map((f) => ({ ...f, weapon: Gun.operator }))}
            unit="seconds"
            active={hover}
            onHover={setHover}
          />
          <div>
            <BarList
              stacked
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
            <div className="mt-4">
              <PlaceList
                unit="seconds"
                active={hover}
                onHover={setHover}
                rows={faces.map((f) => ({
                  id: f.id,
                  name: f.label,
                  side: Side.defender,
                  share: f.rate,
                }))}
              />
            </div>
          </div>
        </div>
      )}
    </Block>
  )
}
