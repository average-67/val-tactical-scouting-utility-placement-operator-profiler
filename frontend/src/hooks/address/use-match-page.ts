import { useNavigate } from '@tanstack/react-router'
import { useHistory } from '@/api/generated'
import { WindowKind } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { usePageSearch, useRouteTeam } from '@/hooks/data/use-teams'

export function useMatchPage() {
  const navigate = useNavigate()
  const team = useRouteTeam() ?? ''
  const { match, matchOn, tab } = usePageSearch()
  const q = useHistory(team, { window: WindowKind.all }, { query: { enabled: !!match } })
  const s = ok(q.data)?.matches.find((m) => m.key === match)
  return {
    team,
    match,
    q,
    s,
    game: matchOn ? s?.games.find((g) => g.map === matchOn) : s?.games[0],
    show: (key: string) =>
      void navigate({
        to: '.',
        replace: true,
        search: (now) => ({ ...now, matchOn: key, round: undefined }),
      }),
    tab: tab ?? ('match' as const),
    open: (next: 'match' | 'calls') =>
      void navigate({
        to: '.',
        replace: true,
        search: (now) => ({ ...now, tab: next === 'calls' ? next : undefined }),
      }),
  }
}
