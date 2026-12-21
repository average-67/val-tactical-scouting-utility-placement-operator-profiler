import { useState } from 'react'
import type { Spot } from '@/api/generated'
import { Block, Note, Seg } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { AbilityIcon } from '@/components/shared/icons'
import { MapView } from '@/components/map/map-view'
import { MapArrows } from '@/components/map/map-arrows'
import { MapSide } from '@/components/map/use-map-view'
import { spotId, spotShare } from '@/components/spots/spots-data'
import { spotArrows } from '@/components/spots/spot-arrows'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { capitalise, mapTitle, SIDE_LABEL } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import type { UtilityView } from './utility-data'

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

type Props = {
  v: UtilityView
  map: string
  spots: Spot[]
  grid?: number
  hover?: string
  onHover: (id?: string) => void
  pin?: string
  onPin: (id?: string) => void
  onSide: (s: MapSide) => void
}

export function UtilityMapBlock({
  v,
  map,
  spots,
  grid,
  hover,
  onHover,
  pin,
  onPin,
  onSide,
}: Props) {
  const [band, setBand] = useState<TimeBand>(TimeBand.any)
  const list = pickSpots(spots, v.allowed, band)
  const active = list.find((s) => spotId(s) === (hover ?? pin))
  const points = list.map((s) => ({
    id: spotId(s),
    ...cellToUv(s.cell, grid),
    weight: s.rounds.count,
    side: s.side,
    ability: s.ability,
    label: `${abilityTitle(s.ability)}${s.callout ? ` at ${s.callout}` : ''}`,
    rate: s.rounds,
  }))
  return (
    <div data-attn="utility-map" className="min-w-0">
      <Block
        title={`Where does their utility go on ${mapTitle(map)}?`}
        sub="Their most repeated spots, by rounds with a cast from there. Hover a row or a mark to see where it is thrown and where it lands."
      >
        <div className="mb-3 flex flex-wrap gap-2">
          <Seg label="Side" value={v.side ?? MapSide.both} options={SIDES} onChange={onSide} />
          <Seg label="When" value={band} options={BANDS} onChange={setBand} />
        </div>
        {list.length === 0 ? (
          <Note>
            No repeated spot for these filters. A spot needs 3 or more rounds with a cast from about
            the same place.
          </Note>
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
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
              {list.map((s, i) => (
                <SpotRow
                  key={spotId(s)}
                  s={s}
                  rank={i + 1}
                  on={active === s}
                  pinned={pin === spotId(s)}
                  onHover={onHover}
                  onPin={onPin}
                />
              ))}
            </ol>
          </div>
        )}
      </Block>
    </div>
  )
}

type RowProps = {
  s: Spot
  rank: number
  on: boolean
  pinned: boolean
  onHover: (id?: string) => void
  onPin: (id?: string) => void
}

function SpotRow({ s, rank, on, pinned, onHover, onPin }: RowProps) {
  const id = spotId(s)
  const by = s.players.length ? s.players.slice(0, 2).join(' and ') : capitalise(s.agent)
  return (
    <li>
      <button
        type="button"
        aria-pressed={pinned}
        onClick={() => onPin(pinned ? undefined : id)}
        onMouseEnter={() => onHover(id)}
        onMouseLeave={() => onHover(undefined)}
        onFocus={() => onHover(id)}
        onBlur={() => onHover(undefined)}
        className={cn(
          'flex w-full items-start gap-3 rounded-md border border-transparent px-2 py-2 text-left max-md:min-h-11 focus-visible:outline-2 focus-visible:outline-ring',
          on && 'border-border bg-secondary',
        )}
      >
        <span className="w-4 pt-0.5 text-label text-faint xn">{rank}</span>
        <AbilityIcon ability={s.ability} size={24} />
        <span className="min-w-0 text-body">
          <span className="font-medium">{abilityTitle(s.ability)}</span>
          {s.callout && <span className="text-muted-foreground"> at {s.callout}</span>}
          <span className="block text-label text-muted-foreground">
            <Share share={s.rounds} unit="rounds" percent />
            {s.median_t !== null && <>, usually at {Math.round(s.median_t)} s</>}, mostly by {by}
          </span>
          {on && <Way s={s} />}
        </span>
      </button>
    </li>
  )
}

// How it is thrown: from where, toward where, and how early.
function Way({ s }: { s: Spot }) {
  const a = s.aim
  return (
    <span className="mt-1 block text-label text-muted-foreground">
      Thrown from {s.callout ?? 'this spot'} on {s.side === 'attacker' ? 'attack' : 'defence'}
      {a?.toward && (
        <>
          , aimed toward {a.toward} in <Share share={a.within} unit="casts" />
        </>
      )}
      . Before 20 s: <Share share={s.early} unit="casts" />.
    </span>
  )
}
