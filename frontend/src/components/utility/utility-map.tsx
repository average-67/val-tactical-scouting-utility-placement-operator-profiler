import { Fragment, useState } from 'react'
import type { AbilityRow, Spot, StackedRow, UtilityLayer } from '@/api/generated'
import { Block, Note, Seg } from '@/components/shared/layout'
import { GoLink } from '@/components/shared/go'
import { CastIcon } from '@/components/shared/icons'
import { fewKey } from '@/components/shared/legend'
import { PlaceList } from '@/components/shared/place-list'
import { HeatMap } from '@/components/map/heat-map'
import { MapView } from '@/components/map/map-view'
import { ReachLayer } from '@/components/map/reach-layer'
import { MapSide } from '@/components/map/use-map-view'
import { spotId, spotShare } from '@/components/spots/spots-data'
import { useFloor } from '@/hooks/use-floor'
import { useLinks } from '@/hooks/use-links'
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

export const BANDS: readonly (readonly [TimeBand, string])[] = [
  [TimeBand.any, 'Any time'],
  [TimeBand.early, '0 → 20\u00a0s'],
  [TimeBand.mid, '20 → 40\u00a0s'],
  [TimeBand.late, '40\u00a0s+'],
]

const LIST_LENGTH = 8

export const Show = { spots: 'spots', heat: 'heat', hits: 'hits', stacks: 'stacks' } as const
export type Show = (typeof Show)[keyof typeof Show]

export const SHOWS: readonly (readonly [Show, string])[] = [
  [Show.spots, 'Usual spots'],
  [Show.heat, 'All casts'],
  [Show.hits, 'Where it hits'],
  [Show.stacks, '3 or more together'],
]
const READ: Record<Show, string> = {
  [Show.spots]: 'Spots they use again and again.',
  [Show.heat]: 'Brighter: more casts from there.',
  [Show.hits]:
    'Brighter: more hits there. An ability counts once a round in each square where it hurt an enemy.',
  [Show.stacks]: 'Places where 3 or more of one kind came in the same round.',
}
const MIN_STACK = 2

// usual time = median live-round cast
export const inBand = (s: Spot, band: TimeBand) =>
  band === TimeBand.any ||
  (s.median_s !== null &&
    (band === TimeBand.early ? s.median_s < 20 : band === TimeBand.mid ? s.median_s < 40 : true) &&
    (band !== TimeBand.mid || s.median_s >= 20) &&
    (band !== TimeBand.late || s.median_s >= 40))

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

export const cutWords = (...words: (string | false | undefined)[]) =>
  capitalise(words.filter(Boolean).join(', ')) || undefined

export const mapAside = (side: string | undefined, picked: boolean, show: Show) => {
  const all = picked && show !== Show.spots
  const tiles = [side, picked && !all && 'whole team'].filter(Boolean).join(', ')
  return [tiles && `Tiles: ${tiles}`, all && 'Whole team'].filter(Boolean).join('. ') || undefined
}

const stackId = (s: StackedRow) => `${s.side}|${s.area}|${s.kind}`

export const pickStacks = (rows: StackedRow[], side: MapSide, allowed: Set<string>) =>
  rows
    .filter(
      (s) =>
        (side === MapSide.both || s.side === side) &&
        s.rounds.count >= MIN_STACK &&
        s.abilities.some((a) => allowed.has(a)),
    )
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
  show: Show
  onShow: (s: Show) => void
  band: TimeBand
  onBand: (b: TimeBand) => void
  missing?: boolean
  aside?: string
}

const countedIn = (show: Show) =>
  show === Show.hits ? 'hits' : show === Show.spots || show === Show.stacks ? 'rounds' : 'casts'

export function UtilityMapBlock(props: Props) {
  const { v, map, show, onShow, band, onBand, missing, aside } = props
  return (
    <div data-attn="utility-map" className="min-w-0">
      <Block
        mark="smoke"
        title={`Utility on ${mapTitle(map)}`}
        sub="Rounds with a cast from the same spot, out of the caster's rounds on that side. The drawing shows where it goes: walls and traps to size, a dashed circle for a throw, whose landing is an estimate: the first wall on its line. Smokes placed on the tactical map have no drawing: their landing is not recorded."
        lead="Choose what to show and an ability."
        aside={aside}
        controls={
          !missing && (
            <>
              <Seg label="Show" value={show} options={SHOWS} onChange={onShow} />
              {show === Show.spots && (
                <Seg label="When" value={band} options={BANDS} onChange={onBand} />
              )}
            </>
          )
        }
      >
        <AbilityPicker v={v} none={missing} />
        {!missing && <Shown {...props} />}
      </Block>
    </div>
  )
}

function Shown(props: Props) {
  const { show } = props
  return (
    <>
      <p className="mt-3 text-muted-foreground">{READ[show]}</p>
      <div data-few={fewKey(countedIn(show))} className="few-said mt-3">
        {show === Show.spots ? (
          <Spots {...props} />
        ) : show === Show.stacks ? (
          <Stacks {...props} />
        ) : (
          <Heat key={show} {...props} hits={show === Show.hits} />
        )}
      </div>
    </>
  )
}

const PAIR = 'mt-4 grid items-start gap-(--g) @3xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]'

function Spots({ v, map, spots: list, grid, metre, hover, onHover, pin, onPin }: Props) {
  const links = useLinks()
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
        map={map}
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
          what: (
            <>
              <GoLink go={links.ability(s.ability, map)}>{abilityTitle(s.ability)}</GoLink>
              {s.concentration?.warn && ', mostly one series'}
            </>
          ),
          note: s.median_s !== null && `usually at ${Math.round(s.median_s)} s`,
        }))}
      />
    </div>
  )
}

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
  const unit = hits ? 'hits' : 'casts'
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

const agentOf = (abilities: AbilityRow[], a: string) =>
  capitalise(abilities.find((r) => r.ability === a)?.agent ?? '')

function Stacks({ v, map, layer, abilities, hover, onHover }: Props) {
  const links = useLinks()
  const list = pickStacks(layer.stacked ?? [], v.side ?? MapSide.both, v.allowed)
  if (list.length === 0)
    return <Note>No area had 3 or more of these casts in 2 rounds or more.</Note>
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
          what: s.abilities.map((a, i) => (
            <Fragment key={a}>
              {i > 0 && ', '}
              <GoLink go={links.ability(a, map)}>{abilityTitle(a)}</GoLink>
            </Fragment>
          )),
          note: '3 or more in one round',
        }))}
      />
    </div>
  )
}
