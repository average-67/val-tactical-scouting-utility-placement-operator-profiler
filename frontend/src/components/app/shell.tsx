import { Link, Outlet, useLocation } from '@tanstack/react-router'
import { ChevronsUpDown } from 'lucide-react'
import { useHealth } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { chooseTarget, FEATURED, NAV, pageOf, UNSCOUTED } from '@/lib/nav/nav'
import { getSavedTeam } from '@/lib/teams/saved-team'
import { ApiDownBanner } from '@/components/errors/api-down'
import { Tip } from '@/components/shared/hint'
import { Intro } from './intro'
import { LICENCE, riotNotice, TEAM_MARKS } from '@/lib/text/notices'
import { TeamTag } from '@/components/teams/team-tag'
import { ThemeToggle } from './theme-toggle'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'

const APP = {
  name: 'Roundbook',
  logo: 'val',
  credit: 'VALORANT and its images (Public Content Catalog) belong to Riot Games.',
}

function useNavTeam() {
  const slug = useRouteTeam()
  const choosing = useLocation({ select: (l) => l.pathname === '/teams' })
  return slug ?? (choosing ? undefined : (getSavedTeam() ?? undefined))
}

function Brand() {
  const team = useNavTeam()
  const search = usePageSearch()
  const className = 'flex items-center gap-2.5 pl-1 text-[18px] font-semibold'
  const mark = (
    <>
      <img src={`/logo-${APP.logo}.png`} alt="" className="brand-mark logo-dark h-[36px]" />
      <img src={`/logo-${APP.logo}-light.png`} alt="" className="brand-mark logo-light h-[36px]" />
      <span>{APP.name}</span>
    </>
  )
  return team ? (
    <Link to="/teams/$team" params={{ team }} search={search} className={className}>
      {mark}
    </Link>
  ) : (
    <Link to="/" className={className}>
      {mark}
    </Link>
  )
}

function TeamCard({ team }: { team: string }) {
  const { options } = useTeamList()
  const { window } = usePageSearch()
  const page = useLocation({ select: (l) => pageOf(l.pathname) })
  const current = options.find((t) => t.slug === team)
  return (
    <div className="rounded-lg border border-border bg-raised p-3">
      <div className="font-label text-label font-medium text-faint">Scouting</div>
      <Link
        {...chooseTarget(page, { window })}
        className="mt-1 flex w-full items-center justify-between gap-2 text-left hover:text-brand-2"
      >
        <TeamTag
          tag={current?.tag ?? team}
          slug={team}
          name={current?.name ?? team}
          current
          className="text-section font-semibold lg:[&_img]:size-12"
        />
        <ChevronsUpDown className="size-4 shrink-0 text-faint" />
      </Link>
    </div>
  )
}

function Page() {
  return (
    <div className="page-in">
      <Outlet />
    </div>
  )
}

function NavLinks({ row }: { row?: boolean }) {
  const team = useNavTeam()
  const search = usePageSearch()
  const groups = team ? NAV : UNSCOUTED
  const scoped = (to: string) => to.includes('$team')
  return (
    <nav className={row ? 'flex gap-1 overflow-x-auto whitespace-nowrap' : 'space-y-[14px]'}>
      {team && (
        <div className={row ? 'contents' : 'space-y-2'}>
          {FEATURED.map((t) => {
            const link = (
              <Link
                to={t.to}
                params={{ team }}
                search={search}
                className={
                  row
                    ? 'lift flex min-h-11 items-center gap-1.5 rounded-md border border-border px-2.5 font-medium text-foreground'
                    : 'lift flex items-center gap-3 rounded-lg border border-border py-2.5 pr-3 pl-3'
                }
                activeProps={{ className: 'border-brand bg-accent-tint' }}
                inactiveProps={{ className: 'bg-raised' }}
              >
                <t.icon className="size-4 shrink-0 text-brand" />
                <span className="min-w-0 font-semibold text-foreground">{t.label}</span>
              </Link>
            )
            return row ? (
              <div key={t.to} className="contents">
                {link}
              </div>
            ) : (
              <div key={t.to} className="relative">
                <Tip tip={t.sub}>{link}</Tip>
              </div>
            )
          })}
        </div>
      )}
      {groups.map((g) => (
        <div key={g.group} className={row ? 'contents' : ''}>
          {!row && (
            <div className="mb-1 px-2.5 font-label text-label font-medium text-faint">
              {g.group}
            </div>
          )}
          {g.items.map((t) => {
            const className = `nav-item relative flex items-center rounded-md px-2.5 font-label font-medium text-muted-foreground hover:text-foreground ${row ? 'min-h-11' : 'py-[9px]'}`
            const children = ({ isActive }: { isActive: boolean }) => (
              <>
                {isActive && <span className="nav-ind" />}
                <span className="relative">{t.label}</span>
              </>
            )
            const common = {
              className,
              activeProps: { className: 'text-foreground' },
              activeOptions: { exact: true, includeSearch: false },
            }
            return scoped(t.to) && team ? (
              <Link key={t.to} {...common} to={t.to} params={{ team }} search={search}>
                {children}
              </Link>
            ) : (
              <Link key={t.to} {...common} to={t.to}>
                {children}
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
  const cut = ok(health.data)
  const team = useNavTeam()
  return (
    <>
      <div className="flex min-h-svh">
        <Intro name={APP.name} logo={APP.logo} />
        <aside className="sticky top-0 hidden h-svh w-[252px] shrink-0 flex-col gap-[14px] overflow-y-auto border-r border-border bg-card px-4 py-5 lg:flex print:hidden">
          <Brand />
          {team && <TeamCard team={team} />}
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
            {team && (
              <div className="px-4 pb-2">
                <TeamCard team={team} />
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
            <div className="mx-auto max-w-[1300px] space-y-1.5">
              <p>{riotNotice(APP.name)}</p>
              <p>
                {APP.credit} {LICENCE} {TEAM_MARKS}
              </p>
              <p className="text-faint">
                By average-67, not affiliated with Cloud9, JetBrains or GRID. Player countries:
                Liquipedia, CC BY-SA 3.0.{' '}
                {cut && cut.status === 'ok'
                  ? `Data up to ${cut.data_cut.replace(' - ', ' ')}: ${cut.played.toLocaleString('en-US')} maps, ${cut.teams.toLocaleString('en-US')} teams.`
                  : cut
                    ? 'No data loaded.'
                    : null}
              </p>
            </div>
          </footer>
        </div>
      </div>
    </>
  )
}
