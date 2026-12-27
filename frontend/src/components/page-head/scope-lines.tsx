import { useOverview } from '@/api/generated'
import type { Side } from '@/api/generated'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'
import type { Scope } from '@/lib/nav/scope'
import { windowLabel } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { capitalise, sideWord } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'

type ScopeLinesProps = { scope: Scope; side?: Side; map?: string; detail?: boolean }

export function ScopeLines({ scope, side, map, detail }: ScopeLinesProps) {
  const team = useRouteTeam() ?? ''
  const { against } = usePageSearch()
  const q = useOverview(
    team,
    { window: scope.window },
    { query: { enabled: !!team && (!!detail || !!map) && !against } },
  )
  const maps = (ok(q.data)?.maps ?? []).filter((m) => !map || m.map === map)
  const [all, seen] = maps.reduce(([a, s], m) => [a + m.maps.total, s + m.detail], [0, 0])
  const split = detail && !against && seen > 0 && seen < all
  const played = split || (map && all > 0) ? all : scope.games
  const line = [
    windowLabel(scope.window),
    side && `${capitalise(sideWord(side))} only`,
    unitCount(played),
    split && `${seen} with round detail`,
  ]
    .filter(Boolean)
    .join(', ')
  return (
    <p
      data-scope
      className="head-sub mt-2 w-fit max-w-[65ch] rounded-sm bg-card/90 text-label text-muted-foreground"
    >
      {line}
    </p>
  )
}
