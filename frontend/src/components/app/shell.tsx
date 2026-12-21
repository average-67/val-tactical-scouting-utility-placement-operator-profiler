import { Link, Outlet, useLocation } from '@tanstack/react-router'
import {
  ChevronsUpDown,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  type LucideIcon,
} from 'lucide-react'
import { Tooltip } from 'radix-ui'
import {
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
} from 'react'
import { create } from 'zustand'
import { cn } from '@/lib/utils'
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
import { ScopeMark } from './scope-mark'
import { TeamBadge } from '@/components/teams/team-badge'
import { Flag } from '@/components/shared/player-flag'
import { teamPlace } from '@/lib/teams/team-info'
import { DisplayMenu } from './display-menu'
import { LateFooter } from './late-footer'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'

const APP = { name: 'Vantage' }

function useNavTeam() {
  return useRouteTeam() ?? getSavedTeam() ?? undefined
}

// the desktop sidebar folds to a rail of icons; the choice is kept in the browser
const RAIL = 76
const WIDE = { min: 208, max: 360, start: 252 }
// below this width a drag folds the sidebar to the rail
const FOLD_AT = 150

const saved = (key: string) => globalThis.localStorage?.getItem(key)
const keep = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // private mode: the choice lasts for this visit
  }
}
const clampWide = (w: number) => Math.round(Math.min(WIDE.max, Math.max(WIDE.min, w)))

type RailState = {
  rail: boolean
  width: number
  toggle: () => void
  resize: (px: number) => void
}

const useRail = create<RailState>((set, get) => ({
  rail: saved('rail') === '1',
  width: clampWide(Number(saved('sidebar-width')) || WIDE.start),
  toggle: () => {
    const rail = !get().rail
    keep('rail', rail ? '1' : '0')
    set({ rail })
  },
  resize: (px) => {
    const rail = px < FOLD_AT
    const width = rail ? get().width : clampWide(px)
    keep('rail', rail ? '1' : '0')
    keep('sidebar-width', String(width))
    set({ rail, width })
  },
}))

// the sidebar's right edge: drag it, or focus it and use the arrow keys, to set the width
function ResizeEdge() {
  const { rail, width, resize, toggle } = useRail()
  const shown = rail ? RAIL : width
  const drag = (down: ReactPointerEvent<HTMLDivElement>) => {
    if (down.button !== 0) return
    down.preventDefault()
    const edge = down.currentTarget
    const side = edge.closest('aside')
    side?.setAttribute('data-dragging', '')
    const before = useRail.getState().width
    const move = (e: PointerEvent) => resize(e.clientX)
    edge.setPointerCapture(down.pointerId)
    edge.addEventListener('pointermove', move)
    edge.addEventListener(
      'lostpointercapture',
      () => {
        edge.removeEventListener('pointermove', move)
        side?.removeAttribute('data-dragging')
        // folded by the drag: unfolding brings back the width it had before
        if (useRail.getState().rail) {
          keep('sidebar-width', String(before))
          useRail.setState({ width: before })
        }
      },
      { once: true },
    )
  }
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 48 : 16
    if (e.key === 'ArrowLeft') resize(rail ? RAIL : width - step)
    else if (e.key === 'ArrowRight') resize(rail ? WIDE.min : width + step)
    else if (e.key === 'Enter') toggle()
    else return
    e.preventDefault()
  }
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Sidebar width"
      aria-valuenow={shown}
      aria-valuemin={RAIL}
      aria-valuemax={WIDE.max}
      tabIndex={0}
      onPointerDown={drag}
      onKeyDown={keys}
      onDoubleClick={toggle}
      className="group/edge absolute inset-y-0 right-0 z-10 w-2 cursor-col-resize touch-none outline-none"
    >
      <span className="absolute inset-y-0 right-0 w-0.5 bg-transparent transition-colors group-hover/edge:bg-brand group-focus-visible/edge:bg-brand group-active/edge:bg-brand" />
    </div>
  )
}

// in the rail the labels are hidden, so each icon names itself on hover and focus
function RailTip({ on, tip, children }: { on: boolean; tip: string; children: ReactElement }) {
  if (!on) return children
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="right"
          sideOffset={12}
          className="z-50 rounded-md border border-border bg-popover px-2.5 py-1.5 font-label text-label text-popover-foreground shadow-3"
        >
          {tip}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

function RailToggle() {
  const { rail, toggle } = useRail()
  const Icon = rail ? PanelLeftOpen : PanelLeftClose
  const label = rail ? 'Expand sidebar' : 'Collapse sidebar'
  return (
    <RailTip on={rail} tip={label}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={!rail}
        onClick={toggle}
        className="tap grid size-8 shrink-0 place-items-center rounded-md text-faint hover:bg-accent-tint hover:text-foreground"
      >
        <Icon aria-hidden className="size-4" />
      </button>
    </RailTip>
  )
}

function Brand({ rail = false }: { rail?: boolean }) {
  const team = useNavTeam()
  const search = usePageSearch()
  const className = cn(
    'flex items-center gap-2.5 text-[length:calc(18px*var(--fs,1))] font-semibold',
    !rail && 'pl-1',
  )
  const mark = (
    <>
      <ScopeMark size={36} live />
      <span className={cn(rail && 'sr-only')}>{APP.name}</span>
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
            'tap group flex w-full items-center gap-3 rounded-lg bg-raised text-left shadow-(--shadow-float)',
            rail ? 'justify-center p-1.5' : 'p-3',
          )}
        >
          <TeamBadge slug={team} tag={current?.tag ?? team} className="size-10" />
          <span className={cn('min-w-0 flex-1', rail && 'hidden')}>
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
            className={cn(
              'size-4 shrink-0 text-muted-foreground group-hover:text-foreground',
              rail && 'hidden',
            )}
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
  | (typeof FEATURED)[number]['to']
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
        <span className="nav-tile grid size-8 shrink-0 place-items-center rounded-md border border-border bg-raised">
          <Icon aria-hidden className="size-4" />
        </span>
      ) : (
        <Icon aria-hidden className="size-4 shrink-0" />
      )}
      <span className={cn('min-w-0', rail && 'sr-only')}>
        <span className="block truncate">{label}</span>
        {brief && (
          <span className="block truncate font-sans text-caption font-normal text-faint">
            {brief}
          </span>
        )}
      </span>
    </>
  )
  const activeOptions = { exact: true, includeSearch: false }
  return (
    <SidebarMenuItem>
      <RailTip on={rail} tip={label}>
        <SidebarMenuButton
          asChild
          className={cn(
            brief && 'gap-3 py-1.5',
            brief && !rail && 'pl-1.5',
            rail && 'justify-center px-0',
          )}
        >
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

function GroupLabel({ rail, children }: { rail: boolean; children: string }) {
  return rail ? (
    <SidebarGroupLabel className="mx-auto mb-2 h-px w-6 bg-border px-0">
      <span className="sr-only">{children}</span>
    </SidebarGroupLabel>
  ) : (
    <SidebarGroupLabel>{children}</SidebarGroupLabel>
  )
}

function NavLinks({ rail = false }: { rail?: boolean }) {
  const team = useNavTeam()
  const search = usePageSearch()
  const { pathname } = useLocation()
  const { list, mark } = useActiveMark(`${pathname} ${team} ${rail}`)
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
          <GroupLabel rail={rail}>Key tools</GroupLabel>
          <SidebarMenu className="space-y-1.5">
            {FEATURED.map((t) => (
              <NavItem key={t.to} {...t} team={team} search={search} rail={rail} />
            ))}
          </SidebarMenu>
        </SidebarGroup>
      )}
      {(team ? NAV : UNSCOUTED).map((g) => (
        <SidebarGroup key={g.group}>
          <GroupLabel rail={rail}>{g.group}</GroupLabel>
          <SidebarMenu>
            {g.items.map((t) => (
              <NavItem
                key={t.to}
                to={t.to}
                label={t.label}
                icon={t.icon}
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
        </Sidebar>
      </SheetContent>
    </Sheet>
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
              'dark-panel sticky top-0 hidden h-svh shrink-0 overflow-x-hidden overflow-y-auto border-r border-border py-5 transition-[width] duration-(--dur) ease-(--ease) data-dragging:transition-none data-dragging:select-none lg:flex print:hidden',
              rail ? 'px-3' : 'px-4',
            )}
            style={{ width: rail ? RAIL : width }}
          >
            <ResizeEdge />
            <SidebarHeader className={cn('gap-2', rail ? 'flex-col' : 'justify-between')}>
              <Brand rail={rail} />
              <RailToggle />
            </SidebarHeader>
            {team && <TeamCard team={team} rail={rail} />}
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
