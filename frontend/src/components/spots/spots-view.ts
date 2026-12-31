import { useState } from 'react'
import { MapSide } from '@/components/map/use-map-view'
import type { SpotFilters } from '@/components/spots/spots-data'
import { numberSpots, spotId, spotKeep } from '@/components/spots/spots-data'
import type { UtilityView } from '@/components/utility/utility-data'
import { BANDS, pickSpots, Show, SHOWS } from '@/components/utility/utility-map'
import { useChoice } from '@/hooks/address/use-pick'
import { usePin } from '@/hooks/address/use-pin'

export function useSpotsView(v: UtilityView) {
  const { team, window, map, against, side: sideParam, agent, player, ability, spotsOut } = v
  const side = sideParam ?? MapSide.both
  const filters: SpotFilters = { side, agent, player, ability }
  const [hover, setHover] = useState<string>()
  const [show, setShow] = useChoice('show', SHOWS)
  const [band, setBand] = useChoice('when', BANDS)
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
