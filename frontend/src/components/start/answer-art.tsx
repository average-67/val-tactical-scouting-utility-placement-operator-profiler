import { type OperatorTimingOut, Side, type Spot, type SpotsOut } from '@/api/generated'
import { gunArt } from '@/components/habits/call-art'
import { CROP_TONE, MapCrop } from '@/components/map/map-crop'
import type { MapPoint } from '@/components/map/use-map-view'
import type { Picture } from '@/components/shared/cards/call-cards'
import { useFloor } from '@/hooks/data/use-floor'
import { cells, cellToUv } from '@/lib/map/layer'
import { castReach } from '@/lib/map/reach'
import { capitalise } from '@/lib/text/format'

const MARKS = 5

type SpotMapProps = { map: string; spot: Spot; grid: number; metre: number }

function SpotMap({ map, spot, grid, metre }: SpotMapProps) {
  const reach = castReach(spot.ability, spot, { floor: useFloor(map), metre, grid })
  const point: MapPoint = {
    id: spot.ability,
    u: reach.u,
    v: reach.v,
    weight: spot.rounds.count,
    side: spot.side,
    agent: capitalise(spot.agent),
    ability: spot.ability,
    tag: spot.owner ?? spot.players[0],
    label: '',
  }
  return <MapCrop map={map} points={[point]} reach={reach} />
}

export const spotArt = (map: string, spot: Spot, { grid, metre }: SpotsOut): Picture => ({
  tone: CROP_TONE,
  art: <SpotMap map={map} spot={spot} grid={grid} metre={metre} />,
})

type Place = { u: number; v: number; count: number }

const operatorArt = (map: string, side: Side, places: Place[], agent?: string): Picture => {
  if (places.length === 0) return gunArt(side, 'operator')
  const points = places.map((p, i) => ({
    id: String(i),
    u: p.u,
    v: p.v,
    weight: p.count,
    side,
    weapon: 'operator',
    agent: agent && capitalise(agent),
    label: '',
  }))
  return { tone: CROP_TONE, art: <MapCrop map={map} points={points} /> }
}

export const sideArt = (map: string, side: Side, timing?: OperatorTimingOut, agent?: string) =>
  operatorArt(
    map,
    side,
    timing
      ? cells(timing.layer)
          .filter((c) => c.side === side)
          .toSorted((a, b) => b.count - a.count)
          .slice(0, MARKS)
      : [],
    agent,
  )

export const windowArt = (
  map: string,
  window: OperatorTimingOut['windows'][number],
  { layer }: OperatorTimingOut,
  agent?: string,
) =>
  operatorArt(
    map,
    Side.defender,
    window.cells.map((c) => ({ ...cellToUv(c.cell, layer.grid), count: c.rounds.count })),
    agent,
  )
