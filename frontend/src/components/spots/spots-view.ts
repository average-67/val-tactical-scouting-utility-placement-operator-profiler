import { useState } from 'react'
import { MapSide } from '@/components/map/use-map-view'
import type { SpotFilters } from '@/components/spots/spots-data'
import { activeRemovals, numberSpots, spotId, spotKeep } from '@/components/spots/spots-data'
import type { UtilityView } from '@/components/utility/utility-data'
import { usePin } from '@/hooks/use-pin'

// The habit spots of the utility page: the same filters as the page, their own pin and hover.
export function useSpotsView(
  v: UtilityView,
  clear: (k: 'side' | 'agent' | 'player' | 'ability') => void,
) {
  const { team, window, map, against, side: sideParam, agent, player, ability, spotsOut } = v
  const side = sideParam ?? MapSide.both
  const filters: SpotFilters = { side, agent, player, ability }
  const [hover, setHover] = useState<string>()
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
  const keep = spotKeep(filters)
  const kept = spots.filter(keep)
  const pinned = pin ? spots.find((s) => spotId(s) === pin) : undefined
  return {
    spots,
    kept,
    pinned,
    hover,
    setHover,
    pin,
    setPin,
    remove: activeRemovals({ filters, sideParam, pin, clear, setPin }),
  }
}
