import { Link, Outlet, useLocation, useNavigate, useSearch } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useFilterValues, useHealth, useTeams } from '@/api/generated'
import { windowLabel } from '@/lib/window'
import { PixelField, SNOW } from './pixel-field'
import { PixelStar, ThemeToggle } from './theme-toggle'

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
  { to: '/method', label: 'Method' },
] as const

export function AppShell() {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const teams = useTeams()
  const teamList = teams.data?.status === 200 ? teams.data.data : []
  const health = useHealth()
  const h = health.data?.status === 200 ? health.data.data : undefined
  return (
    <div className="flex min-h-svh flex-col">
      {SNOW && (
        <div className="pointer-events-none fixed inset-0 -z-10 print:hidden">
          <PixelField density={0.006} fade={false} />
        </div>
      )}
      <div className="game-stripe" />
      <header className="print:hidden relative border-b border-border bg-card">
        <PixelField density={0.02} />
        <div className="relative mx-auto flex h-13 max-w-[1240px] overflow-x-auto items-center gap-4 px-6 whitespace-nowrap">
          <span className="glitch flex shrink-0 items-center gap-2.5 text-[14px] font-semibold">
            <img src="/logo-val.png" alt="" className="logo logo-dark h-[30px]" />
            <img src="/logo-val-light.png" alt="" className="logo logo-light h-[30px]" />
            <span>
              Bounty <span className="text-faint">·</span> Tactics
            </span>
            {SNOW && <PixelStar />}
          </span>
          <nav className="flex h-full gap-1">
            {TABS.map((t) => (
              <Link
                key={t.to}
                to={t.to}
                search={search}
                className="flex items-center px-2 text-muted-foreground transition-colors hover:text-brand-2"
                activeProps={{ className: 'tab-active' }}
                activeOptions={{ exact: true, includeSearch: false }}
              >
                {t.label}
              </Link>
            ))}
          </nav>
          <span className="ml-auto flex items-center gap-1.5 font-mono text-caption text-faint" title="Reading the live API">
            <span className="live-dot" />
            LIVE
          </span>
          <ThemeToggle />
          <label className="flex items-center gap-2 text-muted-foreground">
            Scouting
            <select
              className="max-w-44 truncate rounded-md border border-input bg-background px-2 py-1 text-foreground"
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
      <main className="reveal mx-auto w-full max-w-[1240px] flex-1 px-6 pt-9 pb-18">
        <Outlet />
      </main>
      <footer className="print:hidden border-t border-border py-5 text-label text-muted-foreground">
        <div className="mx-auto max-w-[1240px] px-6">
          <p>
            Bounty · Tactics isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or
            managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
          </p>
          {h && (
            <p className="mt-1.5">
              Data up to {h.data_cut} · {h.maps.toLocaleString('en')} maps · {h.teams} teams · export {h.export_version}
            </p>
          )}
          <p className="mt-1.5 text-faint">Match data: GRID. Agent, ability, weapon, map and role images: VALORANT Public Content Catalog, Riot Games.</p>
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
  const path = useLocation({ select: (l) => l.pathname })
  const tab = Math.max(0, TABS.findIndex((t) => t.to === path))
  return (
    <div className="relative -mx-6 flex flex-wrap items-end justify-between gap-6 overflow-hidden px-6 py-2">
      <PixelField />
      <div className="relative">
        <p className="font-mono text-caption tracking-[0.12em] text-brand uppercase">
          Session {String(tab + 1).padStart(2, '0')} · {TABS[tab].label}
        </p>
        <h1 className="glitch cursor mt-1 text-page font-semibold tracking-[-0.02em]">{teamName}</h1>
        <p className="mt-1 text-muted-foreground">
          {windowLabel(current, f)}
          {games !== undefined && ` · ${games} games`}
          {current === f?.meta?.value && ' · meta window'}
        </p>
      </div>
      <div className="relative flex items-center gap-2">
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
  if (pending) return <div className="mt-10 h-24 animate-pulse rounded-lg bg-accent-tint" aria-label="Loading" />
  if (status && status !== 200) {
    const text: Record<string, string> = {
      no_games_in_window: 'No games for this filter. Try a wider window.',
      below_privacy_floor: 'Too few games to show for this filter.',
      team_not_found: 'Unknown team.',
      invalid_opponent: 'No comparison: this team has no games in this window, or it is the same team.',
    }
    return <p className="mt-10 text-muted-foreground">{(code && text[code]) ?? 'Could not load this page.'}</p>
  }
  return null
}
