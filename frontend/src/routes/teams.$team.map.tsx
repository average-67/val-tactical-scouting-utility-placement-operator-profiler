import { createFileRoute } from '@tanstack/react-router'
import { useFilterValues, useMaps } from '@/api/generated'
import { carry } from '@/lib/nav/carry'
import { PageHead } from '@/components/page-head/page-head'
import { MapCards } from '@/components/map/map-cards'
import { useTeamList } from '@/hooks/use-teams'
import { backPage, chooseSearch } from '@/lib/nav/choose-search'
import { type Go, staysInTab } from '@/lib/nav/go'
import { teamTarget } from '@/lib/nav/nav'
import { windowLabel } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/map')({
  validateSearch: chooseSearch,
  component: ChooseMap,
})

function ChooseMap() {
  const { team } = Route.useParams()
  const { from, ...filters } = Route.useSearch()
  const { name } = useTeamList()
  const f = ok(useFilterValues(team, { window: filters.window }).data)
  const played = new Map((f?.maps ?? []).map((m) => [m.value, m.games]))
  const maps = ok(useMaps().data) ?? []
  const linkOf = (map?: string): Go => ({
    ...teamTarget(team, backPage(from), { ...filters, map }),
    onClick: (e) => staysInTab(e) && carry('map', map),
  })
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
          linkOf={linkOf}
          all={f?.games ?? 0}
        />
      </div>
    </div>
  )
}
