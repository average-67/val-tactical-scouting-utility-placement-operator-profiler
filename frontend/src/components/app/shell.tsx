import { Link, Outlet, useLocation } from '@tanstack/react-router'
import { ChevronsUpDown, Menu, Star, X } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import { useActiveMark } from '@/hooks/use-active-mark'
import { chooseTarget, FEATURED, NAV, pageOf, UNSCOUTED } from '@/lib/nav/nav'
import type { PageSearch } from '@/lib/nav/page-search'
import { getSavedTeam } from '@/lib/teams/saved-team'
import { ApiDownBanner } from '@/components/errors/api-down'
import { Button } from '@/components/ui/button'
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { Intro } from './intro'
import { TeamBadge } from '@/components/teams/team-badge'
import { Flag } from '@/components/shared/player-flag'
import { teamPlace } from '@/lib/teams/team-info'
import { ThemeToggle } from './theme-toggle'
import { BackgroundControls } from './background-controls'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'

const APP = {
  name: 'Roundbook',
  logo: 'val',
}

const FOOTER = [
  { to: '/about', label: 'About' },
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
] as const

function useNavTeam() {
  return useRouteTeam() ?? getSavedTeam() ?? undefined
}

function Brand() {
  const team = useNavTeam()
  const search = usePageSearch()
  const className = 'flex items-center gap-2.5 pl-1 text-[18px] font-semibold'
  const mark = (
    <>
      <img src={`/logo-${APP.logo}.png`} alt="" className="logo-dark h-[36px]" />
      <img src={`/logo-${APP.logo}-light.png`} alt="" className="logo-light h-[36px]" />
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

type TeamCardProps = { team: string }

function TeamCard({ team }: TeamCardProps) {
  const { options } = useTeamList()
  const { window } = usePageSearch()
  const page = useLocation({ select: (l) => pageOf(l.pathname) })
  const current = options.find((t) => t.slug === team)
  const place = current && teamPlace(current)
  return (
    <SidebarGroup>
      <SidebarGroupLabel>
        <span className="flex w-full justify-between">
          Scouting <span className="font-normal text-faint">click to change</span>
        </span>
      </SidebarGroupLabel>
      <Link
        {...chooseTarget(page, { window })}
        aria-label={`Change team, scouting ${current?.name ?? team}`}
        className="tap group flex w-full items-center gap-3 rounded-lg bg-raised p-3 text-left shadow-(--shadow-float)"
      >
        <TeamBadge slug={team} tag={current?.tag ?? team} className="size-10" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-section font-semibold group-hover:text-brand-2">
            {current?.name ?? team}
          </span>
          {place && (
            <span className="mt-0.5 flex items-center gap-1.5 text-caption text-muted-foreground">
              {place.flag && <Flag src={place.flag} />}
              <span className="truncate">{place.label}</span>
            </span>
          )}
          {current && (
            <span className="block text-caption whitespace-nowrap text-faint">{current.sub}</span>
          )}
        </span>
        <ChevronsUpDown
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground"
        />
      </Link>
    </SidebarGroup>
  )
}

function Page() {
  return (
    <div className="page-in">
      <Outlet />
    </div>
  )
}

type NavTo =
  | (typeof FEATURED)[number]['to']
  | (typeof NAV)[number]['items'][number]['to']
  | (typeof UNSCOUTED)[number]['items'][number]['to']

type NavItemProps = {
  to: NavTo
  label: string
  team?: string
  search: PageSearch
  star?: boolean
}

function NavItem({ to, label, team, search, star }: NavItemProps) {
  const children = (
    <>
      <span className="min-w-0">{label}</span>
      {star && <Star aria-hidden className="ml-auto size-3.5 shrink-0 fill-current text-faint" />}
    </>
  )
  const activeOptions = { exact: true, includeSearch: false }
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild>
        {to.includes('$team') && team ? (
          <Link to={to} params={{ team }} search={search} activeOptions={activeOptions}>
            {children}
          </Link>
        ) : (
          <Link to={to} activeOptions={activeOptions}>
            {children}
          </Link>
        )}
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

function NavLinks() {
  const team = useNavTeam()
  const search = usePageSearch()
  const { pathname } = useLocation()
  const { list, mark } = useActiveMark(`${pathname} ${team}`)
  return (
    <SidebarContent ref={list} aria-label="Main" className="relative isolate">
      <span
        ref={mark}
        aria-hidden
        hidden
        className="nav-mark pointer-events-none absolute inset-x-0 top-0 -z-10 rounded-md bg-accent-tint"
      />
      {team && (
        <SidebarGroup>
          <SidebarMenu>
            {FEATURED.map((t) => (
              <NavItem key={t.to} to={t.to} label={t.label} team={team} search={search} star />
            ))}
          </SidebarMenu>
        </SidebarGroup>
      )}
      {(team ? NAV : UNSCOUTED).map((g) => (
        <SidebarGroup key={g.group}>
          <SidebarGroupLabel>{g.group}</SidebarGroupLabel>
          <SidebarMenu>
            {g.items.map((t) => (
              <NavItem key={t.to} to={t.to} label={t.label} team={team} search={search} />
            ))}
          </SidebarMenu>
        </SidebarGroup>
      ))}
    </SidebarContent>
  )
}

function PhoneNav() {
  const team = useNavTeam()
  const [open, setOpen] = useState(false)
  const closeOnLink = (e: MouseEvent) => (e.target as Element).closest('a') && setOpen(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button aria-label="Open navigation" variant="ghost" size="icon" className="size-11">
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent className="dark-panel" onClick={closeOnLink}>
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <Sidebar className="h-full overflow-y-auto px-4 py-5">
          <SidebarHeader className="justify-between">
            <Brand />
            <SheetClose asChild>
              <Button aria-label="Close navigation" variant="ghost" size="icon" className="size-11">
                <X className="size-5" />
              </Button>
            </SheetClose>
          </SidebarHeader>
          {team && <TeamCard team={team} />}
          <NavLinks />
          <SidebarFooter className="gap-3 pt-4">
            <BackgroundControls inline />
          </SidebarFooter>
        </Sidebar>
      </SheetContent>
    </Sheet>
  )
}

export function AppShell() {
  const team = useNavTeam()
  return (
    <>
      <div className="flex min-h-svh">
        <Intro name={APP.name} logo={APP.logo} />
        <Sidebar className="dark-panel sticky top-0 hidden h-svh w-[252px] shrink-0 overflow-y-auto border-r border-border px-4 py-5 lg:flex print:hidden">
          <SidebarHeader>
            <Brand />
          </SidebarHeader>
          {team && <TeamCard team={team} />}
          <NavLinks />
          <SidebarFooter className="items-center justify-between">
            <div className="flex items-center gap-1">
              <BackgroundControls />
            </div>
            <ThemeToggle />
          </SidebarFooter>
        </Sidebar>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="dark-panel sticky top-0 z-10 border-b border-border bg-card lg:hidden print:hidden">
            <div className="flex items-center justify-between gap-3 py-1.5 pr-4 pl-2">
              <div className="flex items-center gap-1">
                <PhoneNav />
                <Brand />
              </div>
              <ThemeToggle />
            </div>
          </header>
          <main className="mx-auto w-full max-w-[1360px] flex-1 px-6 pt-7 pb-16 lg:px-[30px]">
            <ApiDownBanner />
            <Page />
          </main>
          <footer className="border-t border-border px-6 py-4 text-label lg:px-10 print:hidden">
            <nav aria-label="Site" className="mx-auto flex max-w-[1300px] gap-5">
              {FOOTER.map((l) => (
                <Link key={l.to} to={l.to} className="text-faint hover:text-foreground">
                  {l.label}
                </Link>
              ))}
            </nav>
          </footer>
        </div>
      </div>
    </>
  )
}
