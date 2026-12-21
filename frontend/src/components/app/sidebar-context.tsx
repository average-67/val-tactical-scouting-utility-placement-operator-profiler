import { useNavigate } from '@tanstack/react-router'
import { ChevronDown, Map as MapIcon, Swords } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useState, type ReactNode } from 'react'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { useFilterValues } from '@/api/generated'
import type { Field } from '@/components/filters/filter-panel'
import { Options } from '@/components/filters/select'
import { MapImage } from '@/components/shared/map-image'
import { TeamBadge } from '@/components/teams/team-badge'
import { usePageSearch, useTeamList } from '@/hooks/use-teams'
import type { PageSearch } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { rememberMyTeam } from '@/lib/teams/my-team'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { SidebarGroup } from '@/components/ui/sidebar'
import { RailTip } from './sidebar-rail'

type Key = 'map' | 'vs'
type Carry = {
  map?: string
  vs?: string
  pageMap?: string // the map a page that needs one shows when none is chosen
  set: (key: Key, value?: string) => void
}

// The map and the opponent go with the coach from page to page; they last for the visit.
export const useCarry = create<Carry>()(
  persist((set) => ({ set: (key, value) => set({ [key]: value }) }), {
    name: 'carry',
    storage: createJSONStorage(() => sessionStorage),
    partialize: ({ map, vs }) => ({ map, vs }),
  }),
)

// a page that takes the key shows its own value; elsewhere the carried one waits for the next page
const shownOf = (search: PageSearch, key: Key, carried?: string) =>
  key in search ? search[key] : carried

// shown: what the sidebar shows, with the map a page picks itself; else what links carry on
export function useCarriedSearch(team?: string, shown = false) {
  const search = usePageSearch()
  const { map, vs, pageMap } = useCarry()
  const opponent = shownOf(search, 'vs', vs)
  return {
    ...search,
    map: shown && 'map' in search ? (search.map ?? pageMap) : shownOf(search, 'map', map),
    vs: opponent === team ? undefined : opponent,
  }
}

type PickerProps = { field: Field; icon: ReactNode; rail: boolean }

function Picker({ field, icon, rail }: PickerProps) {
  const [open, setOpen] = useState(false)
  const value = field.choices.find((c) => c.value === field.values[0])?.label ?? field.any
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <RailTip on={rail} tip={`${field.label}: ${value}`}>
        <Popover.Trigger
          aria-label={`${field.label}: ${value}`}
          className={cn(
            'group flex w-full items-center gap-3 overflow-hidden rounded-md border text-left transition-colors hover:border-brand hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring',
            field.values.length ? 'border-brand/60' : 'border-border',
            rail ? 'border-transparent p-0' : 'p-1.5',
          )}
        >
          <span className="grid h-6 w-10 shrink-0 place-items-center">{icon}</span>
          <span className="rail-fade min-w-0 flex-1 whitespace-nowrap">
            <span className="block text-caption text-faint">{field.label}</span>
            <span className="block truncate text-label font-medium">{value}</span>
          </span>
          <ChevronDown aria-hidden className="rail-fade size-3.5 shrink-0 text-faint" />
        </Popover.Trigger>
      </RailTip>
      <Popover.Portal>
        <Popover.Content
          side="right"
          align="start"
          sideOffset={8}
          collisionPadding={12}
          className="pop-in z-50 w-[min(18rem,90vw)] rounded-lg border border-border bg-popover p-3 text-foreground shadow-3"
        >
          <Options f={field} done={() => setOpen(false)} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

type ContextProps = { team: string; rail?: boolean }

/** The map and the opponent for every page, under the scouted team. */
export function SidebarContext({ team, rail = false }: ContextProps) {
  const search = usePageSearch()
  const carried = useCarriedSearch(team, true)
  const setCarry = useCarry((s) => s.set)
  const navigate = useNavigate()
  const { name } = useTeamList()
  const f = ok(useFilterValues(team, { window: search.window }).data)
  const choose = (key: Key) => (values: string[]) => {
    const value = values[0]
    setCarry(key, value)
    if (key === 'vs' && value) rememberMyTeam(value)
    if (key in search)
      navigate({ to: '.', search: (s: Record<string, unknown>) => ({ ...s, [key]: value }) })
  }
  const map: Field = {
    key: 'map',
    label: 'Map',
    any: 'All maps',
    values: carried.map ? [carried.map] : [],
    choices: (f?.maps ?? []).map((m) => ({
      value: m.value,
      label: mapTitle(m.value),
      icon: <MapImage map={m.value} width={40} height={22} />,
      note: `${m.maps} maps`,
    })),
    onChange: choose('map'),
  }
  const vs: Field = {
    key: 'vs',
    label: 'Opponent',
    any: 'Any team',
    values: carried.vs ? [carried.vs] : [],
    choices: (f?.opponents ?? []).map((o) => ({
      value: o.value,
      label: name(o.value),
      note: `${o.maps} maps`,
    })),
    onChange: choose('vs'),
  }
  return (
    <SidebarGroup className="space-y-1.5">
      <Picker
        field={map}
        rail={rail}
        icon={
          carried.map ? (
            <MapImage map={carried.map} width={40} height={22} />
          ) : (
            <MapIcon aria-hidden className="size-4 text-muted-foreground" />
          )
        }
      />
      <Picker
        field={vs}
        rail={rail}
        icon={
          carried.vs ? (
            <TeamBadge slug={carried.vs} tag={name(carried.vs)} className="size-6" />
          ) : (
            <Swords aria-hidden className="size-4 text-muted-foreground" />
          )
        }
      />
    </SidebarGroup>
  )
}
