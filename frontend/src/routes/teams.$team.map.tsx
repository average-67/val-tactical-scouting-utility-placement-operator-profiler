import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { LayoutGrid } from 'lucide-react'
import { useFilterValues, useMaps } from '@/api/generated'
import { useCarry } from '@/lib/nav/carry'
import { PageHead } from '@/components/page-head/page-head'
import { Card } from '@/components/ui/card'
import { useTeamList } from '@/hooks/use-teams'
import { mapImage, MapImageKind } from '@/lib/game/val-assets'
import { backPage, chooseSearch } from '@/lib/nav/choose-search'
import { teamTarget } from '@/lib/nav/nav'
import { windowLabel } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/teams/$team/map')({
  validateSearch: chooseSearch,
  component: ChooseMap,
})

const plural = (n: number) => `${n} ${n === 1 ? 'map' : 'maps'}`

function ChooseMap() {
  const { team } = Route.useParams()
  const navigate = useNavigate()
  const { from, ...filters } = Route.useSearch()
  const { name } = useTeamList()
  const f = ok(useFilterValues(team, { window: filters.window }).data)
  const played = new Map((f?.maps ?? []).map((m) => [m.value, m.maps]))
  const maps = [...(ok(useMaps().data) ?? [])].sort(
    (a, b) => (played.get(b) ?? 0) - (played.get(a) ?? 0),
  )
  const pick = (map?: string) => {
    useCarry.getState().set('map', map)
    navigate(teamTarget(team, backPage(from), { ...filters, map }))
  }
  const card = 'dark-panel lift w-full min-w-0 overflow-hidden p-0 text-left'
  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHead
        scrim
        title="Choose the map"
        sub={`Pick a map to read ${name(team)} on it: every page then counts only its games there. ${windowLabel(filters.window ?? 'all')}.`}
      />
      <ul
        aria-label="Pick a map"
        className="mt-(--g) grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4"
      >
        <li>
          <Card asChild className={cn(card, !filters.map && 'ring-1 ring-brand')}>
            <button type="button" onClick={() => pick(undefined)}>
              <span className="grid aspect-[480/105] place-items-center bg-secondary">
                <LayoutGrid aria-hidden className="size-8 text-muted-foreground" />
              </span>
              <span className="block p-4">
                <span className="block font-semibold">All maps</span>
                <span className="block text-caption text-faint">{plural(f?.games ?? 0)}</span>
              </span>
            </button>
          </Card>
        </li>
        {maps.map((m) => {
          const n = played.get(m) ?? 0
          return (
            <li key={m}>
              <Card
                asChild
                className={cn(
                  card,
                  filters.map === m && 'ring-1 ring-brand',
                  n === 0 && 'opacity-45',
                )}
              >
                <button type="button" onClick={() => pick(m)}>
                  <img
                    src={mapImage(m, MapImageKind.list)}
                    alt=""
                    className="aspect-[480/105] w-full object-cover"
                  />
                  <span className="block p-4">
                    <span className="block font-semibold">{mapTitle(m)}</span>
                    <span className="block text-caption text-faint">
                      {n ? `${plural(n)} played` : 'Not played in the window'}
                    </span>
                  </span>
                </button>
              </Card>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
