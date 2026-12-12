import { motion } from 'motion/react'
import { Link, Outlet, useLocation, useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronsUpDown } from 'lucide-react'
import { useEffect } from 'react'
import { useHealth } from '@/api/generated'
import { ok } from '@/lib/api'
import { FEATURED, NAV, UNSCOUTED } from '@/lib/nav'
import { saveTeam } from '@/lib/saved-team'
import { ApiDownBanner } from './error-screens'
import { Hint } from './hint'
import { Intro } from './intro'
import { LICENCE, riotNotice } from './report'
import { TeamDialogProvider, useTeamDialog } from './team-picker'
import type { TeamOption } from './team-picker'
import { TeamTag } from './team-tag'
import { ThemeToggle } from './theme-toggle'
import { useScouting, useTeamList } from './use-teams'

const APP = { name: 'Roundbook', logo: 'val', credit: 'VALORANT and its images (Public Content Catalog) belong to Riot Games.' }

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

/** One team's chooser option (tag, name, sample) by slug. */
export function useTeamOption(slug?: string): TeamOption | undefined {
  return useTeamList().options.find((t) => t.slug === slug)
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
  const { options } = useTeamList()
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

export function AppShell() {
  const teams = useTeamList().options
  const health = useHealth({ query: { staleTime: Infinity } })
  const cut = ok(health.data)
  const search = useSearch({ from: '__root__' })
  const chosen = !!search.team
  useEffect(() => {
    if (chosen) saveTeam(search.team)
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
