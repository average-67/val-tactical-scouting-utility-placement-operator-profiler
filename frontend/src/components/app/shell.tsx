import { Link, Outlet, useLocation } from '@tanstack/react-router'
import { Menu, Star, X } from 'lucide-react'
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
import { TeamTag } from '@/components/teams/team-tag'
import { ThemeToggle } from './theme-toggle'
import { PaletteToggle } from './palette-toggle'
import { SnowToggle } from './snow-toggle'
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
  return (
    <SidebarGroup>
      <SidebarGroupLabel>Scouting</SidebarGroupLabel>
      <Link
        {...chooseTarget(page, { window })}
        className="tap flex w-full items-center justify-between gap-2 rounded-lg bg-raised p-3 text-left shadow-(--shadow-float) hover:text-brand-2"
      >
        <TeamTag
          tag={current?.tag ?? team}
          slug={team}
          name={current?.name ?? team}
          current
          className="text-section font-semibold lg:[&_svg]:size-12"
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
      <SheetContent onClick={closeOnLink}>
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
          <SidebarFooter className="justify-end">
            <SnowToggle />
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
            <PaletteToggle />
            <div className="flex items-center gap-1">
              <SnowToggle />
              <ThemeToggle />
            </div>
          </SidebarFooter>
        </Sidebar>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="dark-panel sticky top-0 z-10 border-b border-border bg-card lg:hidden print:hidden">
            <div className="flex items-center justify-between gap-3 py-1.5 pr-4 pl-2">
              <div className="flex items-center gap-1">
                <PhoneNav />
                <Brand />
              </div>
              <div className="flex items-center gap-1">
                <PaletteToggle />
                <ThemeToggle />
              </div>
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
