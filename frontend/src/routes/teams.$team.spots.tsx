import { useSideSearch } from '@/components/map/use-side-search'
import { MapSide } from '@/components/map/use-map-view'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useState } from 'react'
import { useSpots } from '@/api/generated'
import { useTop } from '@/hooks/use-top'
import { usePageMap } from '@/hooks/page-scope'
import { EmptyState } from '@/components/shared/section'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { splitCsv, mapTitle } from '@/lib/text/format'
import { useNoMap } from '@/hooks/use-no-map'
import { usePin } from '@/hooks/use-pin'
import { ok } from '@/lib/query/api'
import { SpotDetail } from '@/components/spots/spot-detail'
import {
  abilityChoices,
  activeRemovals,
  kpiSpots,
  spotId,
  spotKeep,
  spotList,
  spotPoints,
} from '@/components/spots/spots-data'
import type { SpotFilters } from '@/components/spots/spots-data'
import {
  SpotsKpis,
  SpotsListBlock,
  SpotsMapBlock,
  SpotsVerdict,
} from '@/components/spots/spots-sections'

export const Route = createFileRoute('/teams/$team/spots')({
  validateSearch: pageSearch('window', 'map', 'side', 'agent', 'player', 'ability'),
  component: Spots,
})

function Spots() {
  const { team } = Route.useParams()
  const { side: sideParam, agent: agentParam, player: playerParam, ability } = Route.useSearch()
  const [agent, player] = [splitCsv(agentParam), splitCsv(playerParam)]
  const navigate = useNavigate()
  const onSide = useSideSearch()
  const { window, map } = usePageMap()
  const q = useSpots(team, { map: map ?? '', window }, { query: { enabled: !!team && !!map } })
  const side = sideParam ?? MapSide.both
  const noMap = useNoMap('Spots', team, window, undefined, map)
  const [hover, setHover] = useState<string>()
  const [pin, setPin] = usePin([team, window, map, sideParam, agentParam, playerParam, ability])
  const d = ok(q.data)
  const spots = d?.spots ?? []
  const filters: SpotFilters = { side, agent, player, ability }
  const clear = (key: 'side' | 'agent' | 'player' | 'ability') =>
    navigate({ to: '.', search: (x) => ({ ...x, [key]: undefined }) })
  const setAgent = (a: string) =>
    navigate({ to: '.', search: (x) => ({ ...x, agent: agent.includes(a) ? undefined : a }) })
  const remove = activeRemovals({ filters, sideParam, pin, clear, setPin })
  const keep = spotKeep(filters)
  const list = spotList(spots, keep, pin)
  const shown = useTop(list, 10)
  const rank = new Map(shown.rows.map((s, i) => [spotId(s), i + 1]))
  const kept = spots.filter(keep)
  const pinned = pin ? spots.find((s) => spotId(s) === pin) : undefined
  return (
    <>
      <PageHead
        scope={scopeOf(q.data)}
        artMap={map}
        map={map}
        artWait={!map && !noMap}
        filters={['map', 'side', 'agent', 'player', 'ability']}
        required={['map']}
        abilities={abilityChoices(d)}
      />
      <Status pending={false} res={q.data} />
      {noMap && <EmptyState {...noMap} />}
      {d && map && d.spots.length === 0 && (
        <EmptyState
          what={`No spot on ${mapTitle(map)}`}
          why="A spot is the same cast within 3.5 m in 3 or more rounds, and none has that here. A wider window or another map may have enough."
        />
      )}
      {d && map && d.spots.length > 0 && kept.length === 0 && (
        <EmptyState
          what="No spot for these filters"
          why={`0/${d.spots.length} spots on ${mapTitle(map)} match every filter above.`}
          remove={remove}
        />
      )}
      {d && map && kept.length > 0 && (
        <>
          <SpotsVerdict kept={kept} />
          <SpotsKpis spots={kpiSpots(kept)} />
          <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
            <SpotsMapBlock
              map={map}
              d={d}
              points={spotPoints(kept, d.grid, rank)}
              side={side}
              onSide={onSide}
              hover={hover}
              onHover={setHover}
              pin={pin}
              onPin={setPin}
            />
            <SpotsListBlock
              map={map}
              total={d.spots.length}
              list={list}
              rows={shown.rows}
              toggle={shown.toggle}
              agent={agent}
              onAgent={setAgent}
              hover={hover}
              onHover={setHover}
              pin={pin}
              onPin={setPin}
              remove={remove}
            />
          </div>
          {pinned && (
            <div className="mt-4">
              <SpotDetail
                s={pinned}
                ability={d.abilities.find(
                  (a) => a.ability === pinned.ability && a.agent === pinned.agent,
                )}
              />
            </div>
          )}
        </>
      )}
    </>
  )
}
