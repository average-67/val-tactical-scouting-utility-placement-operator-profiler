import { useSideSearch } from '@/components/map/use-side-search'
import { MapSide } from '@/components/map/use-map-view'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useState } from 'react'
import { useSpots } from '@/api/generated'
import { useTop } from '@/hooks/use-top'
import { SiteReadBlock } from '@/components/spots/site-read-block'
import { usePageMap } from '@/hooks/page-scope'
import { EmptyState } from '@/components/shared/section'
import { PageHead, scopeOf, Status } from '@/components/page-head/page-head'
import { abilityTitle } from '@/lib/map/layer'
import { splitCsv, mapTitle } from '@/lib/text/format'
import { useNoMap } from '@/hooks/use-no-map'
import { usePin } from '@/hooks/use-pin'
import { ok } from '@/lib/query/api'
import {
  activeRemovals,
  habitSpots,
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
  const [theirs, setTheirs] = useState(false)
  const [hover, setHover] = useState<string>()
  const [pin, setPin] = usePin([
    team,
    window,
    map,
    sideParam,
    agentParam,
    playerParam,
    ability,
    theirs,
  ])
  const d = ok(q.data)
  const filters: SpotFilters = { side, agent, player, ability, theirs }
  const clear = (key: 'side' | 'agent' | 'player' | 'ability') =>
    navigate({ to: '.', search: (x) => ({ ...x, [key]: undefined }) })
  const setAgent = (a: string) =>
    navigate({ to: '.', search: (x) => ({ ...x, agent: agent.includes(a) ? undefined : a }) })
  const remove = activeRemovals({ filters, sideParam, pin, clear, setTheirs, setPin })
  const keep = spotKeep(filters)
  const list = spotList(d?.spots ?? [], keep, pin)
  const shown = useTop(list, 10)
  const rank = new Map(shown.rows.map((s, i) => [spotId(s), i + 1]))
  const kept = (d?.spots ?? []).filter(keep)
  const habits = habitSpots(kept)
  return (
    <>
      <PageHead
        scope={scopeOf(q.data)}
        artMap={map}
        artWait={!map && !noMap}
        filters={['map', 'side', 'agent', 'player', 'ability']}
        required={['map']}
        abilities={(d?.abilities ?? [])
          .map((a) => ({
            value: a.ability,
            label: abilityTitle(a.ability),
            note: `${a.rounds.x}/${a.rounds.n} rounds`,
          }))
          .sort((a, b) => a.label.localeCompare(b.label))}
      />
      <Status pending={false} res={q.data} />
      {noMap && <EmptyState {...noMap} />}
      {map && <SiteReadBlock team={team} map={map} window={window} />}
      {d && map && d.spots.length === 0 && (
        <EmptyState
          what={`No repeated spot on ${mapTitle(map)}`}
          why="A spot needs the same cast within 3.5 m in 3 or more rounds, and none has that here. A wider window or another map may have enough."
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
          <SpotsVerdict kept={kept} habits={habits} />
          <SpotsKpis spots={kpiSpots(kept, habits)} />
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
              theirs={theirs}
              onTheirs={setTheirs}
              agent={agent}
              onAgent={setAgent}
              hover={hover}
              onHover={setHover}
              pin={pin}
              onPin={setPin}
              remove={remove}
            />
          </div>
        </>
      )}
    </>
  )
}
