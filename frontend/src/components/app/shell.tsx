import { useSettling } from '@/hooks/use-settling'
import { Link, Outlet, useLocation } from '@tanstack/react-router'
import { ChevronsUpDown, Menu, X, type LucideIcon } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import { cn } from '@/lib/utils'
import { useActiveMark } from '@/hooks/use-active-mark'
import { chooseTarget, NAV, navOf, pageOf, tabOf, UNSCOUTED, USES } from '@/lib/nav/nav'
import { NavMarks } from './nav-marks'
import type { PageSearch } from '@/lib/nav/page-search'
import { getSavedTeam } from '@/lib/nav/carry'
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
import { ScopeMark } from './scope-mark'
import { TeamBadge } from '@/components/teams/team-badge'
import { Flag } from '@/components/shared/player-flag'
import { TipLayer } from '@/components/shared/tip-layer'
import { teamPlace } from '@/lib/teams/team-info'
import { DisplayMenu } from './display-menu'
import { RAIL, RailToggle, ResizeEdge, useRail } from './sidebar-rail'
import { LateFooter } from './late-footer'
import { useCarriedSearch } from '@/hooks/use-carried-search'
import { SidebarContext } from './sidebar-context'
import { CardWinter, SidebarSky, SidebarWinter } from './winter/scenes'
import { APP } from '@/lib/game/app'
import { useDetail, useRouteTeam, useTeamList } from '@/hooks/use-teams'

function useNavTeam() {
  return useRouteTeam() ?? getSavedTeam() ?? undefined
}

function Brand() {
  const team = useNavTeam()
  const search = useCarriedSearch(team, true)
  const className = cn(
    'flex max-w-full items-center gap-2.5 overflow-hidden text-[length:calc(18px*var(--fs,1))] font-semibold',
    'pl-0.5',
  )
  const mark = (
    <>
      <ScopeMark size={36} live />
      <span className="rail-fade whitespace-nowrap">{APP.name}</span>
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

const LONG_NAME = 13

type TeamCardProps = { team: string; rail?: boolean }

function TeamCard({ team, rail = false }: TeamCardProps) {
  const { options } = useTeamList()
  const detail = useDetail(team)
  const search = useCarriedSearch(team, true)
  const page = useLocation({ select: (l) => pageOf(l.pathname) })
  const current = options.find((t) => t.slug === team)
  const place = current && teamPlace(current)
  const name = current?.name ?? team
  return (
    <SidebarGroup className="relative">
      <CardWinter rail={rail} />
      <Link
        {...chooseTarget(page, search)}
        className={cn(
          'tap group flex w-full items-center gap-3 rounded-lg bg-raised text-left shadow-(--shadow-float) ring-1 ring-transparent hover:ring-brand',
          'overflow-hidden transition-[padding] duration-(--rail-dur) ease-(--rail-ease)',
          rail ? 'p-0' : 'p-3',
        )}
      >
        <span className="sr-only">Change team, scouting </span>
        <TeamBadge slug={team} tag={current?.tag ?? team} className="size-10" />
        <span className="rail-fade min-w-0 flex-1 whitespace-nowrap">
          <span
            className={cn(
              'text-section font-semibold group-hover:text-brand-2',
              name.length > LONG_NAME ? 'line-clamp-2 whitespace-normal' : 'block truncate',
            )}
          >
            {name}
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
          {!detail && (
            <span className="block text-caption whitespace-nowrap text-faint">
              {APP.resultsOnly}
            </span>
          )}
        </span>
        <ChevronsUpDown
          aria-hidden
          className="rail-fade size-4 shrink-0 text-muted-foreground group-hover:text-foreground"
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
  | (typeof NAV)[number]['items'][number]['to']
  | (typeof UNSCOUTED)[number]['items'][number]['to']

type NavItemProps = {
  to: NavTo
  label: string
  icon: LucideIcon
  brief?: string
  team?: string
  search: PageSearch
}

function NavItem({ to, label, icon: Icon, brief, team, search }: NavItemProps) {
  const children = (
    <>
      {brief ? (
        <span className="nav-tile grid size-7 shrink-0 place-items-center rounded-md border border-transparent">
          <Icon aria-hidden className="size-4" />
        </span>
      ) : (
        <Icon aria-hidden className="size-4 shrink-0" />
      )}
      <span className="rail-fade min-w-0 whitespace-nowrap">
        <span className="block truncate">{label}</span>
      </span>
      {team && <NavMarks to={to} map={search.map} vs={search.vs} />}
    </>
  )
  const activeOptions = { exact: true, includeSearch: false }
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild className={cn(brief && 'gap-3 py-1', brief ? 'pl-1' : 'px-3')}>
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

const missing = (to: string, search: PageSearch) => {
  const tab = tabOf(to)
  const use = tab ? USES[tab] : undefined
  if (use?.vs === 'needs' && !search.vs) return 'pick one'
  return use?.map === 'needs' && !search.map ? 'pick map' : undefined
}

function GroupLabel({ children, note }: { children: string; note?: string }) {
  return (
    <SidebarGroupLabel className="rail-label relative flex overflow-hidden px-3 whitespace-nowrap">
      <span className="rail-fade">{children}</span>
      {note && <span className="rail-fade ml-auto text-accent-text">{note}</span>}
      <span aria-hidden className="rail-line absolute top-1/2 left-1.5 h-px w-6 bg-border" />
    </SidebarGroupLabel>
  )
}

function NavLinks({ rail = false }: { rail?: boolean }) {
  const team = useNavTeam()
  const search = useCarriedSearch(team, true)
  const { pathname } = useLocation()
  const { name } = useTeamList()
  const detail = useDetail(team)
  const { list, mark } = useActiveMark(`${pathname} ${team} ${rail}`)
  return (
    <SidebarContent ref={list} aria-label="Main" className="relative isolate bg-card/85">
      <span
        ref={mark}
        aria-hidden
        hidden
        className="nav-mark pointer-events-none absolute inset-x-0 top-0 -z-10 rounded-md bg-accent-tint"
      />
      {(team ? navOf(detail) : UNSCOUTED).map((g) => (
        <SidebarGroup key={g.group}>
          <GroupLabel note={team && missing(g.items[0].to, search)}>
            {team && g.group === 'Team' ? name(team) : g.group}
          </GroupLabel>
          <SidebarMenu className="space-y-0.5">
            {g.items.map((t) => (
              <NavItem
                key={t.to}
                to={t.to}
                label={t.label}
                icon={t.icon}
                brief={t.brief}
                team={team}
                search={search}
              />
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
        <Sidebar className="relative isolate h-full overflow-y-auto px-4 py-5">
          <SidebarSky />
          <SidebarHeader className="justify-between">
            <Brand />
            <SheetClose asChild>
              <Button aria-label="Close navigation" variant="ghost" size="icon" className="size-11">
                <X className="size-5" />
              </Button>
            </SheetClose>
          </SidebarHeader>
          {team && <TeamCard team={team} />}
          {team && <SidebarContext team={team} />}
          <NavLinks />
        </Sidebar>
      </SheetContent>
    </Sheet>
  )
}

export function AppShell() {
  const team = useNavTeam()
  const { rail, width } = useRail()
  const settling = useSettling()
  return (
    <>
      <div data-app className="flex min-h-svh">
        <a
          href="#main"
          className="sr-only rounded-md bg-card font-medium ring-2 ring-brand focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2"
        >
          Skip to the page
        </a>
        <Intro name={APP.name} />
        <TipLayer />
        <Sidebar
          data-rail={rail || undefined}
          className={cn(
            'dark-panel sticky top-0 isolate hidden h-svh shrink-0 overflow-x-hidden overflow-y-auto border-r border-border py-5 transition-[width] duration-(--rail-dur) ease-(--rail-ease) data-dragging:transition-none data-dragging:select-none lg:flex print:hidden',
            'px-3',
          )}
          style={{ width: rail ? RAIL : width }}
        >
          <ResizeEdge />
          <SidebarSky />
          <SidebarHeader className={cn('gap-2', rail ? 'flex-col' : 'justify-between')}>
            <Brand />
            <RailToggle />
          </SidebarHeader>
          {team && <TeamCard team={team} rail={rail} />}
          {team && <SidebarContext team={team} rail={rail} />}
          <NavLinks rail={rail} />
          <SidebarWinter rail={rail} />
          <SidebarFooter>
            <DisplayMenu rail={rail} />
          </SidebarFooter>
        </Sidebar>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="dark-panel sticky top-0 z-10 border-b border-border bg-card lg:hidden print:hidden">
            <div className="flex items-center justify-between gap-3 py-1.5 pr-4 pl-2">
              <div className="flex items-center gap-1">
                <PhoneNav />
                <Brand />
              </div>
              <DisplayMenu compact />
            </div>
          </header>
          <main
            id="main"
            tabIndex={-1}
            data-settling={settling || undefined}
            aria-busy={settling}
            className="mx-auto min-h-[calc(100svh-57px)] lg:min-h-svh w-full outline-none max-w-[1360px] flex-1 px-4 pt-(--g) pb-20 sm:px-6 lg:px-8 lg:pt-14 min-[90rem]:px-12 print:min-h-0"
          >
            <ApiDownBanner />
            <Page />
          </main>
          <LateFooter />
        </div>
      </div>
    </>
  )
}
