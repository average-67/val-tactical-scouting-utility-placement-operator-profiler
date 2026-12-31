import { useOverview } from '@/api/generated'
import { usePageSearch, useRouteTeam } from '@/hooks/data/use-teams'
import { ok } from '@/lib/query/api'

type ScopeLinesProps = { window: string; map?: string }

export function ScopeLines({ window, map }: ScopeLinesProps) {
  const team = useRouteTeam() ?? ''
  const { against } = usePageSearch()
  const q = useOverview(team, { window }, { query: { enabled: !!team && !against } })
  const maps = (ok(q.data)?.maps ?? []).filter((m) => !map || m.map === map)
  const [all, seen] = maps.reduce(([a, s], m) => [a + m.maps.total, s + m.detail], [0, 0])
  if (against || seen === 0 || seen >= all) return null
  return (
    <p data-scope className="head-sub mt-2 text-label text-muted-foreground">
      <span className="-mx-1 rounded-sm bg-card/90 box-decoration-clone px-1 py-0.5">
        {seen}/{all} maps have round detail
      </span>
    </p>
  )
}
