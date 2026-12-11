import { Link, Outlet, useLocation, useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronsUpDown, Crosshair, Sparkles } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useFilterValues, useHealth, useTeams } from '@/api/generated'
import { windowLabel } from '@/lib/window'
import { PageFilters } from './page-filters'
import type { FilterKey } from './page-filters'
import type { FilterOption } from './filter-bar'
import { PixelField, SNOW } from './pixel-field'
import { TeamPicker } from './team-picker'
import { PixelStar, ThemeToggle } from './theme-toggle'

const APP = { name: 'Tactical scout', logo: 'val', credit: 'Agent, ability, weapon, map and role images: VALORANT Public Content Catalog, Riot Games.' }

/** Side navigation, the same in both apps: the category's headline tools first, then report, compare and about. */
const FEATURED = [
  { to: '/operator', label: 'Operator', sub: 'Sniper profiler', icon: Crosshair },
  { to: '/maps/utility', label: 'Utility', sub: 'Placement and abilities', icon: Sparkles },
] as const
const NAV = [
  {
    group: 'Report',
    items: [
      { to: '/report', label: 'Summary' },
      { to: '/overview', label: 'Maps and buys' },
      { to: '/players', label: 'Players' },
      { to: '/habits', label: 'Habits' },
      { to: '/veto', label: 'Veto' },
      { to: '/spots', label: 'Spots' },
    ],
  },
  {
    group: 'Compare',
    items: [
      { to: '/matchup', label: 'Comparison' },
      { to: '/sheet', label: 'Brief' },
    ],
  },
  {
    group: 'About',
    items: [
      { to: '/method', label: 'Method' },
      { to: '/about', label: 'Team' },
    ],
  },
] as const
const TABS: readonly { to: string; label: string }[] = [...FEATURED, ...NAV.flatMap((g) => [...g.items])]

function Brand() {
  const search = useSearch({ from: '__root__' })
  return (
    <Link to="/report" search={search} className="flex items-center gap-2.5 text-[15px] font-semibold">
      <img src={`/logo-${APP.logo}.png`} alt="" className="logo logo-dark h-[30px]" />
      <img src={`/logo-${APP.logo}-light.png`} alt="" className="logo logo-light h-[30px]" />
      <span>{APP.name}</span>
      {SNOW && <PixelStar />}
    </Link>
  )
}

function useScouting() {
  const search = useSearch({ from: '__root__' })
  const teams = useTeams()
  const list = teams.data?.status === 200 ? teams.data.data : []
  const filters = useFilterValues(search.team)
  const f = filters.data?.status === 200 ? filters.data.data : undefined
  const team = list.find((t) => t.slug === search.team)
  const window = search.window ?? f?.meta?.value ?? 'all'
  return { search, list, f, team, window }
}

/** Scouted team card: who, how many games, and the window; opens the team picker. */
function TeamCard() {
  const { search, list, f, team, window } = useScouting()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const options = list.map((t) => ({ slug: t.slug, name: t.name, sub: `${t.tag} · ${t.wins}/${t.games} maps won`, group: t.league }))
  return (
    <div className="rounded-lg border border-border bg-background/60 p-3">
      <div className="text-caption font-medium tracking-wide text-faint uppercase">Scouting</div>
      <button type="button" onClick={() => setOpen(true)} className="mt-1 flex w-full items-center justify-between gap-2 text-left hover:text-brand-2">
        <span className="truncate text-section font-semibold">{team?.name ?? search.team}</span>
        <ChevronsUpDown className="size-4 shrink-0 text-faint" />
      </button>
      {team && <div className="text-label text-muted-foreground">{team.league} · {team.wins}/{team.games} maps won</div>}
      <select
        aria-label="Window"
        className="mt-3 w-full rounded-md border border-input bg-background px-2 py-1 text-label"
        value={window}
        onChange={(e) => navigate({ to: '.', search: { ...search, window: e.target.value } })}
      >
        {f?.windows?.map((w) => (
          <option key={w.value} value={w.value}>
            {windowLabel(w.value, f)} ({w.games}){w.value === f?.meta?.value ? ' · meta' : ''}
          </option>
        ))}
      </select>
      <TeamPicker
        open={open}
        title="Choose a team to scout"
        teams={options}
        current={search.team}
        onClose={() => setOpen(false)}
        onPick={(slug) => {
          setOpen(false)
          navigate({ to: '.', search: { ...search, team: slug, window: undefined } })
        }}
      />
    </div>
  )
}

function NavLinks({ row }: { row?: boolean }) {
  const search = useSearch({ from: '__root__' })
  let n = 0
  return (
    <nav className={row ? 'flex gap-1 overflow-x-auto whitespace-nowrap' : 'space-y-4'}>
      <div className={row ? 'contents' : 'space-y-1.5'}>
        {FEATURED.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            search={search}
            className={row ? 'flex items-center gap-1.5 rounded-md px-2 py-1.5 font-medium text-foreground' : 'featured flex items-center gap-3 rounded-lg border border-border px-3 py-2.5 transition-colors hover:border-brand'}
            activeProps={{ className: 'featured-active' }}
          >
            <t.icon className="size-4 shrink-0 text-brand" />
            <span className="min-w-0">
              <span className="block font-semibold text-foreground">{t.label}</span>
              {!row && <span className="block truncate text-caption text-faint">{t.sub}</span>}
            </span>
          </Link>
        ))}
      </div>
      {NAV.map((g) => (
        <div key={g.group} className={row ? 'contents' : ''}>
          {!row && <div className="mb-1 px-2 text-caption font-medium tracking-wide text-faint uppercase">{g.group}</div>}
          {g.items.map((t) => {
            n += 1
            return (
              <Link
                key={t.to}
                to={t.to}
                search={search}
                className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                activeProps={{ className: 'nav-active' }}
                activeOptions={{ exact: true, includeSearch: false }}
              >
                {!row && <span className="font-mono text-caption text-faint">{String(n).padStart(2, '0')}</span>}
                {t.label}
              </Link>
            )
          })}
        </div>
      ))}
    </nav>
  )
}

export function AppShell() {
  const health = useHealth({ query: { staleTime: Infinity } })
  const cut = health.data?.status === 200 ? health.data.data : undefined
  return (
    <div className="flex min-h-svh">
      {SNOW && (
        <div className="pointer-events-none fixed inset-0 -z-10 print:hidden">
          <PixelField density={0.006} fade={false} />
        </div>
      )}
      <aside className="sticky top-0 hidden h-svh w-[248px] shrink-0 flex-col gap-5 overflow-y-auto border-r border-border bg-card px-4 py-5 lg:flex print:hidden">
        <div className="game-stripe -mx-4 -mt-5 mb-1" />
        <Brand />
        <TeamCard />
        <NavLinks />
        <div className="mt-auto flex items-center justify-between text-caption text-faint">
          <span className="flex items-center gap-1.5 font-mono" title="Reading the live API">
            <span className="live-dot" />
            LIVE
          </span>
          <ThemeToggle />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-border bg-card lg:hidden print:hidden">
          <div className="game-stripe" />
          <div className="flex items-center justify-between gap-3 px-4 py-2">
            <Brand />
            <ThemeToggle />
          </div>
          <div className="px-4 pb-2">
            <TeamCard />
          </div>
          <div className="px-2 pb-2">
            <NavLinks row />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1180px] flex-1 px-6 pt-7 pb-16 lg:px-10">
          <Outlet />
        </main>
        <footer className="border-t border-border px-6 py-5 text-label text-muted-foreground lg:px-10 print:hidden">
          <p>
            {APP.name} isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or
            managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
          </p>
          <p className="mt-1.5 text-faint">
            Match data: GRID. {APP.credit}
            {cut && cut.status === 'ok' && ` Data up to ${cut.data_cut} · ${cut.maps} maps, ${cut.teams} teams.`}
            {cut && cut.status !== 'ok' && ' No data loaded.'}
          </p>
        </footer>
      </div>
    </div>
  )
}

/** Page head on one line: what this page is, for whom and over which games; page controls on the right. */
export function PageHead({ games, children, filters, abilities }: { games?: number; children?: ReactNode; filters?: FilterKey[]; abilities?: FilterOption[] }) {
  const { search, f, team, window } = useScouting()
  const path = useLocation({ select: (l) => l.pathname })
  const tab = TABS.find((t) => t.to === path)
  return (
    <>
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
      <div>
        <h1 className="text-page leading-tight font-semibold tracking-[-0.02em]">{tab?.label}</h1>
        <p className="mt-0.5 text-muted-foreground">
          {team?.name ?? search.team} · {windowLabel(window, f)}
          {games !== undefined && ` · ${games} games`}
        </p>
      </div>
      {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
    </div>
    {filters && <PageFilters keys={filters} abilities={abilities} />}
    </>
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
