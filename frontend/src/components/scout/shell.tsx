import { motion } from 'motion/react'
import { Link, Outlet, useLocation, useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronsUpDown, Crosshair, MapPinned } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { useFilterValues, useHealth, useTeams } from '@/api/generated'
import type { ScopeOut } from '@/api/generated'
import { mapTitle } from '@/lib/format'
import { teamTag } from '@/lib/team-tag'
import { windowLabel } from '@/lib/window'
import { PageFilters, sameCut } from './page-filters'
import type { FilterKey } from './page-filters'
import type { Choice } from './filter-panel'
import { ApiDownBanner, ErrorNotice } from './error-screens'
import { Intro } from './intro'
import { LICENCE, riotNotice } from './report'
import { TeamDialogProvider, useTeamDialog } from './team-picker'
import { TeamTag } from './team-tag'
import type { TeamOption } from './team-picker'
import { ThemeToggle } from './theme-toggle'

const APP = { name: 'Roundbook', logo: 'val', credit: 'VALORANT and its images (Public Content Catalog) belong to Riot Games.' }

/** Side navigation, the same in both apps: the category's headline tools first, then report, compare and about. */
const FEATURED = [
  { to: '/operator', label: 'Operator', sub: 'Operator, Outlaw, Marshal, Odin, Judge', icon: Crosshair },
  { to: '/maps/utility', label: 'Utility', sub: 'Placement and abilities', icon: MapPinned },
] as const
const NAV = [
  {
    group: 'Scout',
    items: [
      { to: '/', label: 'Start' },
      { to: '/spots', label: 'Spots' },
      { to: '/players', label: 'Players' },
      { to: '/habits', label: 'Habits' },
      { to: '/overview', label: 'Maps and buys' },
      { to: '/veto', label: 'Map veto' },
    ],
  },
  {
    group: 'Prepare',
    items: [
      { to: '/counters', label: 'Counters' },
      { to: '/matchup', label: 'Head to head' },
      { to: '/report', label: 'Match report' },
    ],
  },
  {
    group: 'Help',
    items: [
      { to: '/accuracy', label: 'Accuracy' },
      { to: '/about', label: 'About' },
    ],
  },
] as const
const TABS: readonly { to: string; label: string }[] = [...FEATURED, ...NAV.flatMap((g) => [...g.items])]

function Brand() {
  const search = useSearch({ from: '__root__' })
  return (
    <Link to="/" search={search} className="flex items-center gap-2.5 text-[15px] font-semibold">
      <img src={`/logo-${APP.logo}.png`} alt="" className="logo-dark h-[30px]" />
      <img src={`/logo-${APP.logo}-light.png`} alt="" className="logo-light h-[30px]" />
      <span>{APP.name}</span>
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
  // Start opens on all maps; every other page on the team's default window
  const start = useLocation({ select: (l) => l.pathname === '/' })
  const window = search.window ?? (start ? 'all' : (f?.meta?.value ?? 'all'))
  return { search, list, f, team, window }
}

/** The team chooser's cards: tag, name, sample and plain text facts; no logos. */
export function useTeamOptions(): TeamOption[] {
  const { list } = useScouting()
  return list.map((t) => ({ slug: t.slug, name: t.name, tag: t.tag || teamTag(t.name), sub: `${t.wins}/${t.games} maps won`, group: t.league, tags: t.series.hidden || t.series.n === 0 ? [t.league] : [t.league, `${t.series.x}/${t.series.n} series won`] }))
}

/** One team's chooser option (tag, name, sample) by slug. */
export function useTeamOption(slug?: string): TeamOption | undefined {
  return useTeamOptions().find((t) => t.slug === slug)
}

/** Filters that name the old team's players, agents, abilities or opponents: a new team starts without them. */
const TEAM_ONLY = { player: undefined, agent: undefined, ability: undefined, against: undefined } as const

/** Opens the one team dialog for the scouted team; a pick keeps the page and the map, resets the window and drops the team's own filters. */
export function useChooseTeam() {
  const { search } = useScouting()
  const navigate = useNavigate()
  const { ask } = useTeamDialog()
  return () => ask({ title: 'Who are you preparing for?', hint: 'Every page then scouts this team.', current: search.team, onPick: (team) => navigate({ to: '.', search: { ...search, team, window: undefined, opponent: search.opponent === team ? undefined : search.opponent, ...TEAM_ONLY } }) })
}

const SEEN = 'team-dialog-seen'

/** The first visit of a browser session opens the dialog on Start once the intro is over; later visits and reduced-motion users skip it. */
function FirstChoice({ ready }: { ready: boolean }) {
  const choose = useChooseTeam()
  const path = useLocation({ select: (l) => l.pathname })
  useEffect(() => {
    if (!ready || path !== '/') return
    try {
      if (sessionStorage.getItem(SEEN)) return
      sessionStorage.setItem(SEEN, '1')
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    } catch {
      return
    }
    choose()
  }, [ready, path]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/** Scouted team card: who and how many games; opens the team dialog. */
function TeamCard() {
  const { search, team } = useScouting()
  const choose = useChooseTeam()
  const options = useTeamOptions()
  const current = options.find((t) => t.slug === search.team)
  return (
    <div className="rounded-lg border border-border bg-background/60 p-3">
      <div className="text-label text-faint">Scouting</div>
      <button type="button" onClick={choose} className="mt-1 flex w-full items-center justify-between gap-2 text-left hover:text-brand-2">
        <TeamTag tag={current?.tag ?? search.team} name={current?.name ?? search.team} current className="text-section font-semibold" />
        <ChevronsUpDown className="size-4 shrink-0 text-faint" />
      </button>
      {team && <div className="text-label text-muted-foreground">{team.league}: {team.wins}/{team.games} maps won</div>}
    </div>
  )
}

const GLIDE = { type: 'spring', stiffness: 520, damping: 42 } as const

/** Each route enters with a short slide; filter changes keep the same path, so they do not replay it. */
function Page() {
  const path = useLocation({ select: (l) => l.pathname })
  return (
    <div key={path} className="page-in">
      <Outlet />
    </div>
  )
}

function NavLinks({ row }: { row?: boolean }) {
  const search = useSearch({ from: '__root__' })
  return (
    <nav className={row ? 'flex gap-1 overflow-x-auto whitespace-nowrap' : 'space-y-4'}>
      <div className={row ? 'contents' : 'space-y-1.5'}>
        {FEATURED.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            search={search}
            className={row ? 'lift flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1.5 font-medium text-foreground shadow-1' : 'lift flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 shadow-1'}
            activeProps={{ className: 'border-brand bg-accent-tint' }}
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
          {!row && <div className="mb-1 px-2 text-label text-faint">{g.group}</div>}
          {g.items.map((t) => (
            <Link
              key={t.to}
              to={t.to}
              search={search}
              className="nav-item relative flex items-center gap-2.5 rounded-md px-2 py-1.5 text-muted-foreground hover:text-foreground"
              activeProps={{ className: 'text-foreground' }}
              activeOptions={{ exact: true, includeSearch: false }}
            >
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId={row ? 'nav-ind-row' : 'nav-ind'} className="nav-ind" transition={GLIDE} />}
                  <span className="relative">{t.label}</span>
                </>
              )}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  )
}

export function AppShell() {
  const teams = useTeamOptions()
  const [introDone, setIntroDone] = useState(false)
  const health = useHealth({ query: { staleTime: Infinity } })
  const cut = health.data?.status === 200 ? health.data.data : undefined
  return (
    <TeamDialogProvider teams={teams}>
    <div className="flex min-h-svh">
      <Intro name={APP.name} logo={APP.logo} onDone={() => setIntroDone(true)} />
      <FirstChoice ready={introDone} />
      <aside className="sticky top-0 hidden h-svh w-[248px] shrink-0 flex-col gap-5 overflow-y-auto border-r border-border bg-card px-4 py-5 lg:flex print:hidden">
        <Brand />
        <TeamCard />
        <NavLinks />
        <div className="mt-auto flex justify-end">
          <ThemeToggle />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-border bg-card lg:hidden print:hidden">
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
          <ApiDownBanner />
          <Page />
        </main>
        <footer className="space-y-1.5 border-t border-border px-6 py-5 text-label text-muted-foreground lg:px-10 print:hidden [&_p]:max-w-[65ch]">
          <p>{riotNotice(APP.name)}</p>
          <p>
            {APP.credit} {LICENCE}
          </p>
          <p className="text-faint">By average-67. Not affiliated with Cloud9, JetBrains or GRID. Player countries from Liquipedia, CC BY-SA 3.0.</p>
          {cut && cut.status === 'ok' && <p className="text-faint">{`Data up to ${cut.data_cut.replace(' - ', ' ')}: ${cut.maps.toLocaleString('en-US')} maps, ${cut.teams.toLocaleString('en-US')} teams.`}</p>}
          {cut && cut.status !== 'ok' && <p className="text-faint">No data loaded.</p>}
        </footer>
      </div>
    </div>
    </TeamDialogProvider>
  )
}

/** Page head: what this page is and over which maps; the window and its count come from the answer's `scope` (window, maps, map, opponent), never from a guess. Page controls on the right. */
export function PageHead({ games, scope, children, filters, abilities, required, labels, title, yours }: { games?: number; scope?: ScopeOut; children?: ReactNode; filters?: FilterKey[]; abilities?: Choice[]; required?: FilterKey[]; labels?: Partial<Record<FilterKey, string>>; title?: string; yours?: boolean }) {
  const { search, f, team, window } = useScouting()
  const { teams } = useTeamDialog()
  const path = useLocation({ select: (l) => l.pathname })
  const tab = TABS.find((t) => t.to === path)
  const used = sameCut(f, scope?.window, window) ? window : (scope?.window ?? window)
  const count = games ?? scope?.maps
  const against = scope?.opponent ? (teams.find((t) => t.slug === scope.opponent)?.name ?? scope.opponent) : undefined
  return (
    <>
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
      <div>
        <h1 className="text-page leading-tight font-semibold tracking-[-0.02em]">{title ?? tab?.label}</h1>
        <p className="mt-0.5 text-muted-foreground">
          {[title ? undefined : (team?.name ?? search.team), windowLabel(used, f), count === undefined ? undefined : `${count} maps`, against ? `against ${against}` : undefined, scope?.map ? mapTitle(scope.map) : undefined].filter(Boolean).join(', ')}
        </p>
      </div>
      {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
    </div>
    {filters && <PageFilters keys={filters} abilities={abilities} required={required} labels={labels} games={games} scope={scope} yours={yours} />}
    </>
  )
}

/** The `scope` echo of a successful team answer, for the page head and the filter bar. */
export const scopeOf = (res?: { status: number; data: unknown }) => (res?.status === 200 ? (res.data as { scope?: ScopeOut }).scope : undefined)

/** Loading and error in one place, from the API's ErrorOut codes and params; `res` is the query's data (status and body). */
export function Status({ pending, res }: { pending: boolean; res?: { status: number; data: unknown } }) {
  // about the height of a page answer, so the content that replaces it does not push the page down
  if (pending) return <div role="status" className="mt-4 h-[520px] animate-pulse rounded-lg bg-accent-tint" aria-label="Loading" />
  if (res && res.status !== 200) {
    const e = res.data as { code?: string; params?: Record<string, string | number> }
    return <ErrorNotice code={e.code} params={e.params} />
  }
  return null
}
