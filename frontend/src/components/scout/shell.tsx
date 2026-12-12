import { motion } from 'motion/react'
import { Link, Outlet, useLocation, useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronsUpDown, Crosshair, MapPinned } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import { useFilterValues, useHealth, useTeams } from '@/api/generated'
import type { ScopeOut } from '@/api/generated'
import { mapTitle } from '@/lib/format'
import { teamTag } from '@/lib/team-tag'
import { windowLabel } from '@/lib/window'
import { PageFilters } from './page-filters'
import type { FilterKey } from './page-filters'
import type { Choice } from './filter-panel'
import { ApiDownBanner, ErrorNotice } from './error-screens'
import { Intro } from './intro'
import { Hint } from './hint'
import { LICENCE, riotNotice } from './report'
import { TeamDialogProvider, useTeamDialog } from './team-picker'
import { TeamTag } from './team-tag'
import type { TeamOption } from './team-picker'
import { ThemeToggle } from './theme-toggle'

const APP = { name: 'Roundbook', logo: 'val', credit: 'VALORANT and its images (Public Content Catalog) belong to Riot Games.' }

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
const UNSCOUTED = [{ group: 'Help', items: [{ to: '/teams', label: 'Choose team' }, ...NAV[2].items] }] as const

export const OPEN_PATHS: readonly string[] = UNSCOUTED[0].items.map((t) => t.to)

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
  const filters = useFilterValues(search.team, undefined, { query: { enabled: !!search.team } })
  const f = filters.data?.status === 200 ? filters.data.data : undefined
  const team = list.find((t) => t.slug === search.team)
  const window = search.window ?? f?.meta?.value ?? 'all'
  return { search, list, f, team, window }
}

export function useTeamOptions(): TeamOption[] {
  const { list } = useScouting()
  return list.map((t) => ({ slug: t.slug, name: t.name, tag: t.tag || teamTag(t.name), sub: `${t.wins}/${t.games} maps won`, group: t.league, tags: t.series.hidden || t.series.n === 0 ? [t.league] : [t.league, `${t.series.x}/${t.series.n} series won`] }))
}

/** One team's chooser option (tag, name, sample) by slug. */
export function useTeamOption(slug?: string): TeamOption | undefined {
  return useTeamOptions().find((t) => t.slug === slug)
}

export function useChooseTeam() {
  const { search } = useScouting()
  const navigate = useNavigate()
  const { ask } = useTeamDialog()
  return () => ask({ title: 'Who are you scouting?', hint: 'Every page then shows this team.', current: search.team, onPick: (team) => navigate({ to: '.', search: { ...search, team, window: undefined } }) })
}

function TeamCard() {
  const { search, team } = useScouting()
  const choose = useChooseTeam()
  const options = useTeamOptions()
  const current = options.find((t) => t.slug === search.team)
  return (
    <div className="rounded-lg border border-border bg-raised p-3">
      <div className="font-label text-label font-medium text-faint">Scouting</div>
      <button type="button" onClick={choose} className="mt-1 flex w-full items-center justify-between gap-2 text-left hover:text-brand-2">
        <TeamTag tag={current?.tag ?? search.team} name={current?.name ?? search.team} current className="text-section font-semibold" />
        <ChevronsUpDown className="size-4 shrink-0 text-faint" />
      </button>
      {team && <div className="text-label text-muted-foreground">{team.league}: {team.wins}/{team.games} maps won</div>}
    </div>
  )
}

const GLIDE = { type: 'spring', stiffness: 520, damping: 42 } as const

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
  const groups = search.team ? NAV : UNSCOUTED
  return (
    <nav className={row ? 'flex gap-1 overflow-x-auto whitespace-nowrap' : 'space-y-[14px]'}>
      {search.team && (
      <div className={row ? 'contents' : 'space-y-2'}>
        {FEATURED.map((t) => (
          <div key={t.to} className={row ? 'contents' : 'relative'}>
            <Link
              to={t.to}
              search={search}
              className={row ? 'lift flex min-h-11 items-center gap-1.5 rounded-md border border-border px-2.5 font-medium text-foreground' : 'lift flex items-center gap-3 rounded-lg border border-border py-2.5 pr-10 pl-3'}
              activeProps={{ className: 'border-brand bg-accent-tint' }}
              inactiveProps={{ className: 'bg-raised' }}
            >
              <t.icon className="size-4 shrink-0 text-brand" />
              <span className="min-w-0 font-semibold text-foreground">{t.label}</span>
            </Link>
            {!row && <Hint label={t.label} className="absolute top-1/2 right-2.5 -translate-y-1/2">{t.sub}</Hint>}
          </div>
        ))}
      </div>
      )}
      {groups.map((g) => (
        <div key={g.group} className={row ? 'contents' : ''}>
          {!row && <div className="mb-1 px-2.5 font-label text-label font-medium text-faint">{g.group}</div>}
          {g.items.map((t) => (
            <Link
              key={t.to}
              to={t.to}
              search={search}
              className={`nav-item relative flex items-center rounded-md px-2.5 font-label font-medium text-muted-foreground hover:text-foreground ${row ? 'min-h-11' : 'py-[9px]'}`}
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

export const TEAM_KEY = 'team'

export function AppShell() {
  const teams = useTeamOptions()
  const health = useHealth({ query: { staleTime: Infinity } })
  const cut = health.data?.status === 200 ? health.data.data : undefined
  const search = useSearch({ from: '__root__' })
  const chosen = !!search.team
  useEffect(() => {
    if (!chosen) return
    try {
      localStorage.setItem(TEAM_KEY, search.team)
    } catch {
      return
    }
  }, [chosen, search.team])
  return (
    <TeamDialogProvider teams={teams}>
    <div className="flex min-h-svh">
      <Intro name={APP.name} logo={APP.logo} />
      <aside className="sticky top-0 hidden h-svh w-[252px] shrink-0 flex-col gap-[14px] overflow-y-auto border-r border-border bg-card px-4 py-5 lg:flex print:hidden">
        <Brand />
        {chosen && <TeamCard />}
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
          {chosen && (
            <div className="px-4 pb-2">
              <TeamCard />
            </div>
          )}
          <div className="px-2 pb-2">
            <NavLinks row />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-6 pt-7 pb-16 lg:px-[30px]">
          <ApiDownBanner />
          <Page />
        </main>
        <footer className="border-t border-border px-6 py-5 text-label text-muted-foreground lg:px-10 print:hidden">
        <div className="mx-auto max-w-[1300px] space-y-1.5 [&_p]:max-w-[65ch]">
          <p>{riotNotice(APP.name)}</p>
          <p>
            {APP.credit} {LICENCE}
          </p>
          <p className="text-faint">By average-67. Not affiliated with Cloud9, JetBrains or GRID. Player countries from Liquipedia, CC BY-SA 3.0.</p>
          {cut && cut.status === 'ok' && <p className="text-faint">{`Data up to ${cut.data_cut.replace(' - ', ' ')}: ${cut.maps.toLocaleString('en-US')} maps, ${cut.teams.toLocaleString('en-US')} teams.`}</p>}
          {cut && cut.status !== 'ok' && <p className="text-faint">No data loaded.</p>}
        </div>
        </footer>
      </div>
    </div>
    </TeamDialogProvider>
  )
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

function Horizon() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const draw = () => {
      const w = (cv.width = Math.ceil(cv.clientWidth / 3))
      const h = (cv.height = Math.round(cv.clientHeight / 3))
      ctx.fillStyle = getComputedStyle(cv).getPropertyValue('--brand').trim()
      for (let y = 0; y < h; y++) {
        const r = y / h
        ctx.globalAlpha = 0.18 + 0.5 * r
        for (let x = 0; x < w; x++) {
          const k = r ** 1.3 * (0.62 + 0.38 * Math.sin(1.33 - x * 0.045 + r * 2)) * (0.8 + 0.2 * Math.sin(0.87 + x * 0.011))
          if (BAYER[(y % 4) * 4 + (x % 4)] / 16 < k) ctx.fillRect(x, y, 1, 1)
        }
      }
    }
    const size = new ResizeObserver(draw)
    size.observe(cv)
    const theme = new MutationObserver(draw)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => {
      size.disconnect()
      theme.disconnect()
    }
  }, [])
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-12 w-full [image-rendering:pixelated] lg:h-18" />
}

const ART = 'url(/val/splash-ascent.webp)'
const FADE = 'linear-gradient(90deg, transparent 10%, black 70%)'

export function PageHead({ games, scope, children, filters, abilities, required, labels, title, art = true }: { games?: number; scope?: ScopeOut; children?: ReactNode; filters?: FilterKey[]; abilities?: Choice[]; required?: FilterKey[]; labels?: Partial<Record<FilterKey, string>>; title?: string; art?: boolean }) {
  const { search, f, team, window } = useScouting()
  const { teams } = useTeamDialog()
  const path = useLocation({ select: (l) => l.pathname })
  const tab = TABS.find((t) => t.to === path)
  const scouted = !!search.team
  const name = team?.name ?? search.team
  const used = scope?.window ?? window
  const count = games ?? scope?.maps
  const against = scope?.opponent ? (teams.find((t) => t.slug === scope.opponent)?.name ?? scope.opponent) : undefined
  const kpis = team ? [...(team.series.hidden || team.series.n === 0 ? [] : [{ label: 'Series won', x: team.series.x, n: team.series.n }]), { label: 'Maps won', x: team.wins, n: team.games }] : []
  return (
    <>
    <div className="relative overflow-hidden rounded-lg border border-border bg-card px-4 pt-5 pb-12 md:px-8 md:pt-[30px] lg:pb-18">
      {art && <div aria-hidden className="pointer-events-none absolute inset-0 bg-cover opacity-28 print:hidden" style={{ backgroundImage: ART, backgroundPosition: 'center 22%', maskImage: FADE, WebkitMaskImage: FADE }} />}
      <Horizon />
      <div className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="min-w-0">
          {scouted && (
            <p className="mb-2.5 font-label text-[13px] font-medium text-muted-foreground">
              <span className="text-brand">{'{'}</span> {name}
              {team?.league && `, ${team.league}`} <span className="text-brand">{'}'}</span>
            </p>
          )}
          <h1 className="text-[35px] leading-[0.95] font-bold break-words lg:text-[56px]">{title ?? tab?.label}</h1>
          {scouted && (
            <p className="mt-2.5 text-muted-foreground">
              {[title ? undefined : name, windowLabel(used, f), count === undefined ? undefined : `${count} maps`, against ? `against ${against}` : undefined, scope?.map ? mapTitle(scope.map) : undefined].filter(Boolean).join(', ')}
            </p>
          )}
        </div>
        {((scouted && kpis.length > 0) || children) && (
          <div className="flex flex-col items-start gap-3 lg:items-end">
            {scouted && kpis.length > 0 && (
              <dl className="flex rounded-md bg-raised py-3.5">
                {kpis.map((k) => (
                  <div key={k.label} className="flex flex-col-reverse border-l border-border px-3 first:border-0 md:px-[22px]">
                    <dt className="mt-1.5 font-label text-[11px] font-medium text-faint">{k.label}</dt>
                    <dd className="font-label text-[34px] leading-none font-bold tracking-[-0.02em]">
                      {k.x}
                      <span className="text-base font-medium text-faint">/{k.n}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
          </div>
        )}
      </div>
    </div>
    {filters && <PageFilters keys={filters} abilities={abilities} required={required} labels={labels} games={games} scope={scope} />}
    </>
  )
}

/** The `scope` echo of a successful team answer, for the page head and the filter bar. */
export const scopeOf = (res?: { status: number; data: unknown }) => (res?.status === 200 ? (res.data as { scope?: ScopeOut }).scope : undefined)

/** Loading and error in one place, from the API's ErrorOut codes and params; `res` is the query's data (status and body). */
export function Status({ pending, res }: { pending: boolean; res?: { status: number; data: unknown } }) {
  if (pending) return <div className="mt-10 h-24 animate-pulse rounded-lg bg-accent-tint" aria-label="Loading" />
  if (res && res.status !== 200) {
    const e = res.data as { code?: string; params?: Record<string, string | number> }
    return <ErrorNotice code={e.code} params={e.params} />
  }
  return null
}
