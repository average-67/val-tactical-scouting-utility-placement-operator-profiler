import { useSettling } from '@/hooks/screen/use-settling'
import { Link, Outlet, useLocation } from '@tanstack/react-router'
import { Menu, X, type LucideIcon } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import { rem } from '@/lib/app/grow'
import { cn } from '@/lib/utils'
import { useActiveMark } from '@/hooks/screen/use-active-mark'
import { chooseTarget, NAV, navOf, pageOf, tabOf, UNSCOUTED, USES } from '@/lib/nav/nav'
import { NavMarks } from '@/components/app/sidebar/nav-marks'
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
import { ScopeMark } from '@/components/app/sidebar/scope-mark'
import { TeamBadge } from '@/components/teams/team-badge'
import { TeamCounts } from '@/components/teams/team-counts'
import { Flag } from '@/components/shared/pictures/player-flag'
import { TipLayer } from '@/components/shared/tips/tip-layer'
import { teamPlace } from '@/lib/teams/team-info'
import { DisplayMenu } from './display-menu'
import { RAIL, RailToggle, ResizeEdge, useRail } from '@/components/app/sidebar/sidebar-rail'
import { LateFooter } from '@/components/app/footer/late-footer'
import { useCarriedSearch } from '@/hooks/address/use-carried-search'
import { SideTeam } from '@/components/app/sidebar/side-team'
import { SidebarContext } from '@/components/app/sidebar/sidebar-context'
import { SidebarSky } from './winter/scenes'
import { useCarryOpponent } from '@/hooks/address/use-carry-opponent'
import { useDetail, useRouteTeam, useTeamList } from '@/hooks/data/use-teams'
import { tipOn } from '@/lib/app/tips/tips'
import { APP } from '@/lib/game/app'

function useNavTeam() {
  return useRouteTeam() ?? getSavedTeam() ?? undefined
}

function Brand() {
  const team = useNavTeam()
  const className = cn(
    'flex max-w-full items-center gap-2.5 overflow-hidden text-[length:var(--text-lg)] font-semibold',
    'pl-0.5 max-lg:min-h-11',
  )
  const mark = (
    <>
      <ScopeMark size={40} live />
      <span className="rail-fade whitespace-nowrap">{APP.name}</span>
    </>
  )
  return team ? (
    <Link to="/teams/$team" params={{ team }} className={className}>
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
  const detail = useDetail(team)
  const page = useLocation({ select: (l) => pageOf(l.pathname) })
  const current = options.find((t) => t.slug === team)
  const place = current && teamPlace(current)
  return (
    <SidebarGroup className="relative">
      <SideTeam
        go={chooseTarget(page)}
        label="Change team, scouting"
        art={<TeamBadge slug={team} tag={current?.tag ?? team} className="size-10" />}
        name={current?.name ?? team}
        rail={rail}
        big
      >
        {place && (
          <span className="mt-0.5 flex items-center gap-1.5 text-caption text-muted-foreground">
            {place.flag && <Flag src={place.flag} />}
            <span className="truncate">{place.label}</span>
          </span>
        )}
        {current && <TeamCounts team={current} />}
        {!detail && (
          <span className="block text-caption whitespace-nowrap text-faint">{APP.resultsOnly}</span>
        )}
      </SideTeam>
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
  vs?: string
}

function NavItem({ to, label, icon: Icon, brief, team, vs }: NavItemProps) {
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
      {team && <NavMarks to={to} vs={vs} />}
    </>
  )
  const activeOptions = { exact: true, includeSearch: false }
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        className={cn('max-lg:min-h-11', brief && 'gap-3 py-1', brief ? 'pl-1' : 'px-3')}
      >
        {to.includes('$team') && team ? (
          <Link
            to={to}
            params={{ team }}
            search={{ vs }}
            activeOptions={activeOptions}
            {...tipOn(brief)}
          >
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

const missing = (to: string, vs?: string) => {
  const tab = tabOf(to)
  return tab && USES[tab]?.vs === 'needs' && !vs ? 'choose one' : undefined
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
  const vs = useCarriedSearch(team, true).vs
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
          <GroupLabel note={team && missing(g.items[0].to, vs)}>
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
                vs={vs}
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
      <SheetContent onClick={closeOnLink}>
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <Sidebar
          data-tip-theme="neutral"
          className="relative isolate h-full overflow-y-auto px-4 py-5"
        >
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
  useCarryOpponent()
  const team = useNavTeam()
  const { rail, width } = useRail()
  const settling = useSettling()
  const path = useLocation({ select: (l) => l.pathname })
  return (
    <>
      <div data-app className="flex min-h-svh">
        <a
          href="#main"
          className="sr-only rounded-md bg-card font-medium ring-[0.125rem] ring-brand focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2"
        >
          Skip to the page
        </a>
        <Intro name={APP.name} />
        <TipLayer key={path} />
        <Sidebar
          data-tip-theme="neutral"
          data-rail={rail || undefined}
          className={cn(
            'sticky top-0 isolate hidden h-svh shrink-0 overflow-x-hidden overflow-y-auto border-r border-border py-5 transition-[width] duration-(--rail-dur) ease-(--rail-ease) data-dragging:transition-none data-dragging:select-none lg:flex print:hidden',
            'px-3',
          )}
          style={{ width: rem(rail ? RAIL : width) }}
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
          <SidebarFooter className="mt-auto">
            <DisplayMenu rail={rail} />
          </SidebarFooter>
        </Sidebar>
        <div className="flex min-w-0 flex-1 flex-col">
          <header
            data-tip-theme="neutral"
            className="sticky top-0 z-35 border-b border-border bg-card lg:hidden print:hidden"
          >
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
            className="mx-auto min-h-[calc(100svh-3.5rem-1px)] lg:min-h-svh w-full outline-none max-w-340 flex-1 px-4 pt-(--g) pb-20 sm:px-6 lg:px-8 lg:pt-14 min-[90rem]:px-12 print:min-h-0"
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
