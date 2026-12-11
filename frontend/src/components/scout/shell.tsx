import { Link, Outlet, useNavigate, useSearch } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useFilterValues, useTeams } from '@/api/generated'
import { windowLabel } from '@/lib/window'

/** Top bar tabs, one per feature page. Add a page here when its route exists. */
const TABS = [
  { to: '/overview', label: 'Overview' },
  { to: '/veto', label: 'Veto' },
  { to: '/habits', label: 'Habits' },
  { to: '/players', label: 'Players' },
  { to: '/operator', label: 'Operator' },
  { to: '/maps/utility', label: 'Utility' },
  { to: '/spots', label: 'Spots' },
  { to: '/matchup', label: 'Matchup' },
  { to: '/sheet', label: 'Brief' },
] as const

export function AppShell() {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const teams = useTeams()
  const teamList = teams.data?.status === 200 ? teams.data.data : []
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-13 max-w-[1120px] items-center gap-6 px-8">
          <span className="flex items-center gap-2.5 text-[14px] font-semibold">
            <img src="/logo.png" alt="" className="h-[26px]" />
            Tactical scout
          </span>
          <nav className="flex h-full gap-1">
            {TABS.map((t) => (
              <Link
                key={t.to}
                to={t.to}
                search={search}
                className="flex items-center px-2.5 text-muted-foreground hover:text-foreground"
                activeProps={{ className: 'text-foreground shadow-[inset_0_-2px_0_var(--brand)]' }}
                activeOptions={{ exact: true, includeSearch: false }}
              >
                {t.label}
              </Link>
            ))}
          </nav>
          <label className="ml-auto flex items-center gap-2 text-muted-foreground">
            Scouting
            <select
              className="rounded-md border border-input bg-background px-2 py-1 text-foreground"
              value={search.team}
              onChange={(e) => navigate({ to: '.', search: { ...search, team: e.target.value, window: undefined } })}
            >
              {teamList.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1120px] flex-1 px-8 pt-9 pb-18">
        <Outlet />
      </main>
      <footer className="border-t border-border py-5 text-label text-muted-foreground">
        <div className="mx-auto max-w-[1120px] px-8">
          <p>
            Tactical scout isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or
            managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
          </p>
          <p className="mt-1.5 text-faint">Match data: GRID. Agent, map and role images: VALORANT Public Content Catalog, Riot Games.</p>
        </div>
      </footer>
    </div>
  )
}

/** Page head: the scouted team, the window in words, the game count and the window picker. */
export function PageHead({ games, children }: { games?: number; children?: ReactNode }) {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const teams = useTeams()
  const filters = useFilterValues(search.team)
  const teamName = (teams.data?.status === 200 ? teams.data.data : []).find((t) => t.slug === search.team)?.name ?? search.team
  const f = filters.data?.status === 200 ? filters.data.data : undefined
  const current = search.window ?? f?.meta?.value ?? 'all'
  return (
    <div className="flex flex-wrap items-end justify-between gap-6">
      <div>
        <h1 className="text-page font-semibold tracking-[-0.02em]">{teamName}</h1>
        <p className="mt-1 text-muted-foreground">
          {windowLabel(current, f)}
          {games !== undefined && ` · ${games} games`}
          {current === f?.meta?.value && ' · meta window'}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {children}
        <select
          aria-label="Window"
          className="rounded-md border border-input bg-background px-2 py-1 text-label text-muted-foreground"
          value={current}
          onChange={(e) => navigate({ to: '.', search: { ...search, window: e.target.value } })}
        >
          {f?.windows?.map((w) => (
            <option key={w.value} value={w.value}>
              {windowLabel(w.value, f)} ({w.games})
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}

/** Loading, error and empty in one place, from the API's ErrorOut codes. */
export function Status({ pending, status, code }: { pending: boolean; status?: number; code?: string }) {
  if (pending) return <div className="mt-10 h-24 animate-pulse rounded-lg bg-card" aria-label="Loading" />
  if (status && status !== 200) {
    const text: Record<string, string> = {
      no_games_in_window: 'No games for this filter. Try a wider window.',
      below_privacy_floor: 'Too few games to show for this filter.',
      team_not_found: 'Unknown team.',
    }
    return <p className="mt-10 text-muted-foreground">{(code && text[code]) ?? 'Could not load this page.'}</p>
  }
  return null
}
