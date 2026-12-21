import { useState } from 'react'
import { MapSide } from '@/components/map/use-map-view'
import type { SpotFilters } from '@/components/spots/spots-data'
import {
  activeRemovals,
  numberSpots,
  spotId,
  spotKeep,
  spotList,
} from '@/components/spots/spots-data'
import type { UtilityView } from '@/components/utility/utility-data'
import { useTop } from '@/hooks/use-top'
import { usePin } from '@/hooks/use-pin'
import { spotArrows } from '@/components/spots/spot-arrows'
import type { DotMark } from '@/components/map/map-arrows'
import { abilityTitle, cellToUv } from '@/lib/map/layer'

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
  const list = spotList(spots, keep, pin)
  const shown = useTop(list, 10)
  const rank = new Map(shown.rows.map((s, i) => [spotId(s), i + 1]))
  const active = (id: string) => hover === id || pin === id
  const pinned = pin ? spots.find((s) => spotId(s) === pin) : undefined
  const grid = spotsOut?.grid
  const dots: DotMark[] = kept.map((s) => ({
    id: spotId(s),
    at: cellToUv(s.cell, grid),
    count: s.rounds.count,
    total: s.rounds.total,
    side: s.side,
    title:
      `${abilityTitle(s.ability)}: ${s.rounds.count}/${s.rounds.total} rounds, spot ${rank.get(spotId(s)) ?? ''}`.replace(
        /, spot $/,
        '',
      ),
    on: active(spotId(s)),
    onPick: (id) => setPin(pin === id ? undefined : id),
    onHover: setHover,
  }))
  return {
    spots,
    kept,
    list,
    shown,
    rank,
    pinned,
    hover,
    setHover,
    pin,
    setPin,
    dots,
    arrows: spotArrows(kept, grid, active),
    remove: activeRemovals({ filters, sideParam, pin, clear, setPin }),
  }
}
