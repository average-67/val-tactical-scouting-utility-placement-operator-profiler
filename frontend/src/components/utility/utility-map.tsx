import { useState } from 'react'
import type { AbilityRow, Spot, StackedRow, UtilityLayer } from '@/api/generated'
import { Block, Note, Seg } from '@/components/shared/layout'
import { CastIcon } from '@/components/shared/icons'
import { PlaceList } from '@/components/shared/place-list'
import { HeatMap } from '@/components/map/heat-map'
import { MapView } from '@/components/map/map-view'
import { ReachLayer } from '@/components/map/reach-layer'
import { SIDE_OPTIONS } from '@/components/map/side-options'
import { MapSide } from '@/components/map/use-map-view'
import { spotId, spotShare } from '@/components/spots/spots-data'
import { useFloor } from '@/hooks/use-floor'
import { heatCells, heatPlaces, type HeatSpot } from '@/lib/map/heat'
import { kindLabel } from '@/hooks/utility-view'
import { abilityTitle, cells, cellToUv } from '@/lib/map/layer'
import { castReach } from '@/lib/map/reach'
import { capitalise, mapTitle } from '@/lib/text/format'
import { calloutUv } from '@/lib/game/callouts'
import type { UtilityView } from './utility-data'
import { AbilityPicker } from './utility-tiles'

export const TimeBand = { any: 'any', early: 'early', mid: 'mid', late: 'late' } as const
export type TimeBand = (typeof TimeBand)[keyof typeof TimeBand]

const BANDS: readonly (readonly [TimeBand, string])[] = [
  [TimeBand.any, 'Any time'],
  [TimeBand.early, '0 to 20 s'],
  [TimeBand.mid, '20 to 40 s'],
  [TimeBand.late, '40 s and later'],
]

export const LIST_LENGTH = 8

export const Show = { spots: 'spots', heat: 'heat', hits: 'hits', stacks: 'stacks' } as const
export type Show = (typeof Show)[keyof typeof Show]

const SHOWS: readonly (readonly [Show, string])[] = [
  [Show.spots, 'Usual spots'],
  [Show.heat, 'All casts'],
  [Show.hits, 'Where it hits'],
  [Show.stacks, '3 or more together'],
]
const READ: Record<Show, string> = {
  [Show.spots]: 'Spots they use again and again.',
  [Show.heat]: 'Brighter: more casts from there.',
  [Show.hits]: 'Brighter: enemies are hit there more often.',
  [Show.stacks]: 'Places where 3 or more of one kind came in the same round.',
}
const MIN_STACK = 2

// A spot's usual time is its median live-round cast; a spot with none has no time to filter by.
export const inBand = (s: Spot, band: TimeBand) =>
  band === TimeBand.any ||
  (s.median_t !== null &&
    (band === TimeBand.early ? s.median_t < 20 : band === TimeBand.mid ? s.median_t < 40 : true) &&
    (band !== TimeBand.mid || s.median_t >= 20) &&
    (band !== TimeBand.late || s.median_t >= 40))

// The spots to show: the chosen ability classes and time, most rounds first.
export const pickSpots = (
  spots: Spot[],
  allowed: Set<string>,
  band: TimeBand,
  limit = LIST_LENGTH,
) =>
  spots
    .filter((s) => allowed.has(s.ability) && inBand(s, band))
    .sort((a, b) => spotShare(b) - spotShare(a) || b.rounds.count - a.rounds.count)
    .slice(0, limit)

export const stackId = (s: StackedRow) => `${s.side}|${s.area}|${s.kind}`

// The areas where 3 or more casts of a kind came in one round, seen in 2 or more rounds.
export const pickStacks = (rows: StackedRow[], side: MapSide) =>
  rows
    .filter((s) => (side === MapSide.both || s.side === side) && s.rounds.count >= MIN_STACK)
    .sort((a, b) => b.rounds.count - a.rounds.count)
    .slice(0, LIST_LENGTH)

type Props = {
  v: UtilityView
  map: string
  spots: Spot[]
  layer: UtilityLayer
  metre: number
  abilities: AbilityRow[]
  grid?: number
  hover?: string
  onHover: (id?: string) => void
  pin?: string
  onPin: (id?: string) => void
  onSide: (s: MapSide) => void
}

export function UtilityMapBlock(props: Props) {
  const { v, map, onSide } = props
  const [band, setBand] = useState<TimeBand>(TimeBand.any)
  const [show, setShow] = useState<Show>(Show.spots)
  return (
    <div data-attn="utility-map" className="min-w-0">
      <Block
        title={`Where does their utility go on ${mapTitle(map)}?`}
        sub="Rounds with a cast from the same spot, out of the caster's rounds on that side. The drawing shows where it goes: walls and traps to size, a dashed circle for a throw, whose landing is an estimate (the first wall on its line). Smokes placed on the tactical map have no drawing: their landing is not recorded."
        lead="Pick an ability, then what to show."
      >
        <AbilityPicker v={v} />
        <div className="mt-4 flex flex-wrap gap-2">
          <Seg label="Show" value={show} options={SHOWS} onChange={setShow} />
          <Seg
            label="Side"
            value={v.side ?? MapSide.both}
            options={SIDE_OPTIONS}
            onChange={onSide}
          />
          {show === Show.spots && (
            <Seg label="When" value={band} options={BANDS} onChange={setBand} />
          )}
        </div>
        <p className="mt-3 text-muted-foreground">{READ[show]}</p>
        {show === Show.spots ? (
          <Spots {...props} band={band} />
        ) : show === Show.stacks ? (
          <Stacks {...props} />
        ) : (
          <Heat key={show} {...props} hits={show === Show.hits} />
        )}
      </Block>
    </div>
  )
}

const PAIR = 'mt-4 grid items-start gap-(--g) lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]'

function Spots({
  v,
  map,
  spots,
  grid,
  metre,
  hover,
  onHover,
  pin,
  onPin,
  band,
}: Props & { band: TimeBand }) {
  const list = pickSpots(spots, v.allowed, band)
  const active = list.find((s) => spotId(s) === (hover ?? pin))
  const floor = useFloor(map)
  const reaches = list.map((s) => castReach(spotId(s), s, { floor, metre, grid }))
  if (list.length === 0)
    return <Note>No spot was used in 3 or more rounds with these filters.</Note>
  const points = list.map((s, i) => ({
    id: spotId(s),
    u: reaches[i].u,
    v: reaches[i].v,
    tag: s.owner ?? s.players[0],
    weight: s.rounds.count,
    side: s.side,
    agent: capitalise(s.agent),
    ability: s.ability,
    label: `${abilityTitle(s.ability)}${s.callout ? ` at ${s.callout}` : ''}`,
    rate: s.rounds,
  }))
  return (
    <div className={PAIR}>
      <MapView
        map={map}
        points={points}
        unit="rounds"
        limit={LIST_LENGTH}
        quiet
        hover={hover}
        onHover={onHover}
        lit={v.on}
        selected={pin}
        onSelect={onPin}
        layer={
          <ReachLayer
            reaches={reaches}
            active={active && spotId(active)}
            onHover={onHover}
            onPick={(id) => onPin(pin === id ? undefined : id)}
          />
        }
      />
      <PlaceList
        unit="rounds"
        percent
        active={active && spotId(active)}
        pinned={pin}
        onHover={onHover}
        onPick={(id) => onPin(pin === id ? undefined : id)}
        rows={list.map((s) => ({
          id: spotId(s),
          name: s.callout ?? 'Open ground',
          side: s.side,
          share: s.rounds,
          league: s.league,
          icon: <CastIcon agent={capitalise(s.agent)} ability={s.ability} size={36} />,
          player: s.owner ?? s.players[0],
          what: `${abilityTitle(s.ability)}${s.concentration?.warn ? ', mostly one series' : ''}`,
          note: s.median_t !== null && `usually at ${Math.round(s.median_t)} s`,
        }))}
      />
    </div>
  )
}

// Every cast (or every round an enemy was hit) as squares, with the busiest places beside it.
function Heat({ v, map, layer, grid, hits }: Props & { hits: boolean }) {
  const [hover, setHover] = useState<string>()
  const side = v.side ?? MapSide.both
  const kept = (x: { side?: string; ability?: string }) =>
    v.allowed.has(x.ability ?? '') && (side === MapSide.both || x.side === side)
  const rows: HeatSpot[] = hits
    ? (layer.hits ?? [])
        .filter(kept)
        .map((h) => ({ ...cellToUv(h.cell, grid), count: h.rounds.count }))
    : cells(layer).filter(kept)
  const found = heatCells(rows)
  const unit = hits ? 'rounds with a hit' : 'casts'
  if (found.length === 0)
    return (
      <Note>
        {hits ? 'No enemy was hurt by this utility here.' : 'No cast to draw with these filters.'}
      </Note>
    )
  return (
    <div className={PAIR}>
      <HeatMap map={map} cells={found} unit={unit} active={hover} onHover={setHover} />
      <PlaceList
        unit={unit}
        percent
        active={hover}
        onHover={setHover}
        rows={heatPlaces(map, found).map((p) => ({
          id: p.name,
          side: side === MapSide.both ? undefined : side,
          ...p,
        }))}
      />
    </div>
  )
}

// who casts an ability, as the list of the team's abilities has it
const agentOf = (abilities: AbilityRow[], a: string) =>
  capitalise(abilities.find((r) => r.ability === a)?.agent ?? '')

function Stacks({ v, map, layer, abilities, hover, onHover }: Props) {
  const list = pickStacks(layer.stacked ?? [], v.side ?? MapSide.both)
  if (list.length === 0)
    return <Note>No area had 3 or more casts of one kind in 2 rounds or more.</Note>
  const points = list.flatMap((s) => {
    const at = calloutUv(map, s.area)
    return at
      ? [
          {
            id: stackId(s),
            ...at,
            weight: s.rounds.count,
            side: s.side,
            ability: s.abilities[0],
            agent: agentOf(abilities, s.abilities[0]) || undefined,
            label: `${kindLabel(s.kind)} at ${s.area}`,
            rate: s.rounds,
          },
        ]
      : []
  })
  return (
    <div className={PAIR}>
      <MapView
        map={map}
        points={points}
        unit="rounds"
        limit={LIST_LENGTH}
        quiet
        hover={hover}
        onHover={onHover}
      />
      <PlaceList
        unit="rounds"
        percent
        active={hover}
        onHover={onHover}
        rows={list.map((s) => ({
          id: stackId(s),
          name: s.area,
          side: s.side,
          share: s.rounds,
          icon: (
            <span className="flex w-20 shrink-0 gap-2">
              {s.abilities.slice(0, 2).map((a) => (
                <CastIcon key={a} agent={agentOf(abilities, a)} ability={a} size={34} />
              ))}
            </span>
          ),
          what: s.abilities.map(abilityTitle).join(', '),
          note: '3 or more in one round',
        }))}
      />
    </div>
  )
}
