import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useFilterValues, useMaps } from '@/api/generated'
import { useCarry } from '@/lib/nav/carry'
import { PageHead } from '@/components/page-head/page-head'
import { MapCards } from '@/components/map/map-cards'
import { useTeamList } from '@/hooks/use-teams'
import { backPage, chooseSearch } from '@/lib/nav/choose-search'
import { teamTarget } from '@/lib/nav/nav'
import { windowLabel } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/map')({
  validateSearch: chooseSearch,
  component: ChooseMap,
})

function ChooseMap() {
  const { team } = Route.useParams()
  const navigate = useNavigate()
  const { from, ...filters } = Route.useSearch()
  const { name } = useTeamList()
  const f = ok(useFilterValues(team, { window: filters.window }).data)
  const played = new Map((f?.maps ?? []).map((m) => [m.value, m.maps]))
  const maps = ok(useMaps().data) ?? []
  const pick = (map?: string) => {
    useCarry.getState().set('map', map)
    navigate(teamTarget(team, backPage(from), { ...filters, map }))
  }
  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHead
        scrim
        title="Choose the map"
        sub={`Pick a map to read ${name(team)} on it: every page then counts only its games there. ${windowLabel(filters.window ?? 'all')}.`}
      />
      <div className="mt-(--g)">
        <MapCards
          maps={maps}
          played={played}
          selected={filters.map}
          onPick={pick}
          all={f?.games ?? 0}
        />
      </div>
    </div>
  )
}
