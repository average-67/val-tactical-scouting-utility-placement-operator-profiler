import { useState } from 'react'
import { MapSide } from '@/components/map/use-map-view'
import type { SpotFilters } from '@/components/spots/spots-data'
import { numberSpots, spotId, spotKeep } from '@/components/spots/spots-data'
import type { UtilityView } from '@/components/utility/utility-data'
import { pickSpots, Show, TimeBand } from '@/components/utility/utility-map'
import { usePin } from '@/hooks/use-pin'

export function useSpotsView(v: UtilityView) {
  const { team, window, map, against, side: sideParam, agent, player, ability, spotsOut } = v
  const side = sideParam ?? MapSide.both
  const filters: SpotFilters = { side, agent, player, ability }
  const [hover, setHover] = useState<string>()
  const [show, setShow] = useState<Show>(Show.spots)
  const [band, setBand] = useState<TimeBand>(TimeBand.any)
  const [pin, setPin] = usePin([
    team,
    window,
    map,
    against,
    sideParam,
    agent.join(),
    player.join(),
    ability,
    'spot',
  ])
  const spots = spotsOut?.spots ?? []
  numberSpots(spots)
  const list = pickSpots(spots.filter(spotKeep(filters)), v.allowed, band)
  const pinned = show === Show.spots ? list.find((s) => spotId(s) === pin) : undefined
  return { list, pinned, hover, setHover, pin, setPin, show, setShow, band, setBand }
}
