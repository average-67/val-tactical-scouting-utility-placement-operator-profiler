import { useState } from 'react'
import type { AbilityRow, Spot, StackedRow } from '@/api/generated'
import { Block, Note, Seg } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { AbilityIcon, CastIcon, SideDot } from '@/components/shared/icons'
import { PlayerFlag } from '@/components/shared/player-flag'
import { MapView } from '@/components/map/map-view'
import { MapArrows } from '@/components/map/map-arrows'
import { MapSide } from '@/components/map/use-map-view'
import { spotId, spotShare } from '@/components/spots/spots-data'
import { spotArrows } from '@/components/spots/spot-arrows'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { capitalise, mapTitle, SIDE_LABEL } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { calloutUv } from '@/lib/game/callouts'
import { percentOf, solid } from '@/lib/stats/shapes'
import { kindAbility, type UtilityView } from './utility-data'

export const TimeBand = { any: 'any', early: 'early', mid: 'mid', late: 'late' } as const
export type TimeBand = (typeof TimeBand)[keyof typeof TimeBand]

const BANDS: readonly (readonly [TimeBand, string])[] = [
  [TimeBand.any, 'Any time'],
  [TimeBand.early, '0 to 20 s'],
  [TimeBand.mid, '20 to 40 s'],
  [TimeBand.late, '40 s and later'],
]
const SIDES: readonly (readonly [MapSide, string])[] = [
  [MapSide.both, 'Both sides'],
  [MapSide.attacker, SIDE_LABEL[MapSide.attacker]],
  [MapSide.defender, SIDE_LABEL[MapSide.defender]],
]

export const LIST_LENGTH = 8

export const Show = { spots: 'spots', stacks: 'stacks' } as const
export type Show = (typeof Show)[keyof typeof Show]

const SHOWS: readonly (readonly [Show, string])[] = [
  [Show.spots, 'Repeated spots'],
  [Show.stacks, '3 or more at once'],
]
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
  stacks: StackedRow[]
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
        sub="Rounds with a cast from the same spot, out of the caster's rounds on that side; the line on a bar is the league. Hover a row or a mark to see where it flies."
      >
        <div className="mb-3 flex flex-wrap gap-2">
          <Seg label="Show" value={show} options={SHOWS} onChange={setShow} />
          <Seg label="Side" value={v.side ?? MapSide.both} options={SIDES} onChange={onSide} />
          {show === Show.spots && (
            <Seg label="When" value={band} options={BANDS} onChange={setBand} />
          )}
        </div>
        {show === Show.spots ? <Spots {...props} band={band} /> : <Stacks {...props} />}
      </Block>
    </div>
  )
}

const PAIR = 'grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]'

function Spots({
  v,
  map,
  spots,
  grid,
  hover,
  onHover,
  pin,
  onPin,
  band,
}: Props & { band: TimeBand }) {
  const list = pickSpots(spots, v.allowed, band)
  const active = list.find((s) => spotId(s) === (hover ?? pin))
  if (list.length === 0)
    return <Note>No spot was used in 3 or more rounds with these filters.</Note>
  const points = list.map((s) => ({
    id: spotId(s),
    ...cellToUv(s.cell, grid),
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
        layer={active && <MapArrows marks={spotArrows([active], grid, () => true)} />}
      />
      <ol className="min-w-0">
        {list.map((s) => {
          const id = spotId(s)
          return (
            <SpotRow
              key={id}
              s={s}
              on={active === s}
              pinned={pin === id}
              onHover={(on) => onHover(on ? id : undefined)}
              onPin={() => onPin(pin === id ? undefined : id)}
            />
          )
        })}
      </ol>
    </div>
  )
}

type RowProps = {
  s: Spot
  on: boolean
  pinned: boolean
  onHover: (on: boolean) => void
  onPin: () => void
}

// One spot: who casts what, where, how often against the league, and when.
function SpotRow({ s, on, pinned, onHover, onPin }: RowProps) {
  const player = s.owner ?? s.players[0]
  return (
    <li>
      <button
        type="button"
        aria-pressed={pinned}
        onClick={onPin}
        onMouseEnter={() => onHover(true)}
        onMouseLeave={() => onHover(false)}
        onFocus={() => onHover(true)}
        onBlur={() => onHover(false)}
        className={cn(
          'flex w-full items-center gap-4 rounded-md border border-transparent px-2 py-2 text-left focus-visible:outline-2 focus-visible:outline-ring',
          on && 'border-border bg-secondary',
        )}
      >
        <CastIcon agent={capitalise(s.agent)} ability={s.ability} size={36} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <SideDot side={s.side} />
              <span className="truncate font-medium">{s.callout ?? 'Open ground'}</span>
              {player && (
                <span className="truncate text-label text-muted-foreground max-sm:hidden">
                  <PlayerFlag handle={player} />
                  {player}
                  {s.owner && ', always'}
                </span>
              )}
            </span>
            <Share share={s.rounds} unit="rounds" percent />
          </span>
          <LeagueBar s={s} />
          <span className="mt-1 flex justify-between gap-3 text-caption text-muted-foreground">
            <span>
              {abilityTitle(s.ability)}
              {player && <span className="sm:hidden">, {player}</span>}
            </span>
            <span>
              {s.concentration?.warn && 'mostly one series'}
              {s.concentration?.warn && s.median_t !== null && ', '}
              {s.median_t !== null && `${Math.round(s.median_t)} s`}
            </span>
          </span>
        </span>
      </button>
    </li>
  )
}

const LeagueBar = ({ s }: { s: Spot }) => (
  <span className="relative mt-1.5 block h-1.5 rounded-full bg-track">
    <span
      className={cn(
        'absolute inset-y-0 left-0 rounded-full',
        s.side === MapSide.attacker ? 'bg-side-1' : 'bg-side-2',
      )}
      style={{ width: `${percentOf(s.rounds)}%` }}
    />
    {solid(s.league) && (
      <span
        className="absolute -inset-y-1 w-0.5 bg-foreground"
        style={{ left: `${percentOf(s.league)}%` }}
      >
        <span className="sr-only">League {percentOf(s.league)}%</span>
      </span>
    )}
  </span>
)

function Stacks({ v, map, stacks, abilities, hover, onHover }: Props) {
  const list = pickStacks(stacks, v.side ?? MapSide.both)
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
            ability: kindAbility(abilities, s.kind),
            label: `${capitalise(s.kind)} at ${s.area}`,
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
      <ol className="min-w-0">
        {list.map((s) => {
          const icon = kindAbility(abilities, s.kind)
          return (
            <li
              key={stackId(s)}
              onMouseEnter={() => onHover(stackId(s))}
              onMouseLeave={() => onHover(undefined)}
              className={cn(
                'flex items-center gap-3 rounded-md px-2 py-2.5',
                hover === stackId(s) && 'bg-secondary',
              )}
            >
              <SideDot side={s.side} />
              {icon && <AbilityIcon ability={icon} size={24} />}
              <span className="min-w-0 flex-1 truncate font-medium">{s.area}</span>
              <span className="text-label text-muted-foreground">{s.kind}</span>
              <Share share={s.rounds} unit="rounds" percent />
            </li>
          )
        })}
      </ol>
    </div>
  )
}
