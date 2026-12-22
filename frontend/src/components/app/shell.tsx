import { Link, Outlet, useLocation } from '@tanstack/react-router'
import { ChevronsUpDown, Menu, X, type LucideIcon } from 'lucide-react'
import { Tooltip } from 'radix-ui'
import { useState, type MouseEvent } from 'react'
import { cn } from '@/lib/utils'
import { useActiveMark } from '@/hooks/use-active-mark'
import { chooseTarget, NAV, pageOf, tabOf, UNSCOUTED, USES } from '@/lib/nav/nav'
import { NavMarks } from './nav-marks'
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
import { ScopeMark } from './scope-mark'
import { TeamBadge } from '@/components/teams/team-badge'
import { Flag } from '@/components/shared/player-flag'
import { teamPlace } from '@/lib/teams/team-info'
import { DisplayMenu } from './display-menu'
import { RAIL, RailTip, RailToggle, ResizeEdge, useRail } from './sidebar-rail'
import { LateFooter } from './late-footer'
import { SidebarContext, useCarriedSearch } from './sidebar-context'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'

const APP = { name: 'Vantage' }

function useNavTeam() {
  return useRouteTeam() ?? getSavedTeam() ?? undefined
}

// the desktop sidebar folds to a rail of icons; the choice is kept in the browser
function Brand() {
  const team = useNavTeam()
  const search = usePageSearch()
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

type TeamCardProps = { team: string; rail?: boolean }

function TeamCard({ team, rail = false }: TeamCardProps) {
  const { options } = useTeamList()
  const { window } = usePageSearch()
  const page = useLocation({ select: (l) => pageOf(l.pathname) })
  const current = options.find((t) => t.slug === team)
  const place = current && teamPlace(current)
  return (
    <SidebarGroup>
      <RailTip on={rail} tip={`Change team: ${current?.name ?? team}`}>
        <Link
          {...chooseTarget(page, { window })}
          aria-label={`Change team, scouting ${current?.name ?? team}`}
          className={cn(
            'tap group flex w-full items-center gap-3 rounded-lg bg-raised text-left shadow-(--shadow-float) ring-1 ring-transparent hover:ring-brand',
            'overflow-hidden transition-[padding] duration-(--rail-dur) ease-(--rail-ease)',
            rail ? 'p-0' : 'p-3',
          )}
        >
          <TeamBadge slug={team} tag={current?.tag ?? team} className="size-10" />
          <span className="rail-fade min-w-0 flex-1 whitespace-nowrap">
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
            className="rail-fade size-4 shrink-0 text-muted-foreground group-hover:text-foreground"
          />
        </Link>
      </RailTip>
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
  rail: boolean
}

function NavItem({ to, label, icon: Icon, brief, team, search, rail }: NavItemProps) {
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
      <RailTip on tip={rail ? label : (brief ?? label)}>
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
      </RailTip>
    </SidebarMenuItem>
  )
}

// what a group of tabs still needs from the two pickers above it
const missing = (to: string, search: PageSearch) => {
  const tab = tabOf(to)
  const use = tab ? USES[tab] : undefined
  if (use?.vs === 'needs' && !search.vs) return 'pick opponent'
  return use?.map === 'needs' && !search.map ? 'pick map' : undefined
}

// in the rail the group name fades out and a short line marks where the group starts
function GroupLabel({ children, note }: { children: string; note?: string }) {
  return (
    <SidebarGroupLabel className="relative flex overflow-hidden px-3 whitespace-nowrap">
      <span className="rail-fade">{children}</span>
      {note && <span className="rail-fade ml-auto text-accent-text">{note}</span>}
      <span aria-hidden className="rail-line absolute top-1/2 left-3 h-px w-6 bg-border" />
    </SidebarGroupLabel>
  )
}

function NavLinks({ rail = false }: { rail?: boolean }) {
  const team = useNavTeam()
  const search = useCarriedSearch(team, true)
  const { pathname } = useLocation()
  const { name } = useTeamList()
  const { list, mark } = useActiveMark(`${pathname} ${team} ${rail}`)
  return (
    <SidebarContent ref={list} aria-label="Main" className="relative isolate">
      <span
        ref={mark}
        aria-hidden
        hidden
        className="nav-mark pointer-events-none absolute inset-x-0 top-0 -z-10 rounded-md bg-accent-tint"
      />
      {(team ? NAV : UNSCOUTED).map((g) => (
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
                rail={rail}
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
    <Tooltip.Provider delayDuration={200}>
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
                <Button
                  aria-label="Close navigation"
                  variant="ghost"
                  size="icon"
                  className="size-11"
                >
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
    </Tooltip.Provider>
  )
}

export function AppShell() {
  const team = useNavTeam()
  const { rail, width } = useRail()
  return (
    <>
      <div data-app className="flex min-h-svh">
        <Intro name={APP.name} />
        <Tooltip.Provider delayDuration={200}>
          <Sidebar
            data-rail={rail || undefined}
            className={cn(
              'dark-panel sticky top-0 hidden h-svh shrink-0 overflow-x-hidden overflow-y-auto border-r border-border py-5 transition-[width] duration-(--rail-dur) ease-(--rail-ease) data-dragging:transition-none data-dragging:select-none lg:flex print:hidden',
              'px-3',
            )}
            style={{ width: rail ? RAIL : width }}
          >
            <ResizeEdge />
            <SidebarHeader className={cn('gap-2', rail ? 'flex-col' : 'justify-between')}>
              <Brand />
              <RailToggle />
            </SidebarHeader>
            {team && <TeamCard team={team} rail={rail} />}
            {team && <SidebarContext team={team} rail={rail} />}
            <NavLinks rail={rail} />
            <SidebarFooter>
              <DisplayMenu rail={rail} />
            </SidebarFooter>
          </Sidebar>
        </Tooltip.Provider>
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
          <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 pt-(--g) pb-16 sm:px-6 lg:px-8">
            <ApiDownBanner />
            <Page />
          </main>
          <LateFooter />
        </div>
      </div>
    </>
  )
}
