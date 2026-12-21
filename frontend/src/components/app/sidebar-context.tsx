import { Link, useLocation, useMatches } from '@tanstack/react-router'
import { ChevronsUpDown, LayoutGrid, Swords } from 'lucide-react'
import type { ReactNode } from 'react'
import { useFilterValues } from '@/api/generated'
import { MapImage } from '@/components/shared/map-image'
import { Flag } from '@/components/shared/player-flag'
import { TeamBadge } from '@/components/teams/team-badge'
import { usePageSearch, useTeamList } from '@/hooks/use-teams'
import { useCarry } from '@/lib/nav/carry'
import { pageOf } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { teamPlace } from '@/lib/teams/team-info'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { SidebarGroup } from '@/components/ui/sidebar'
import { RailTip } from './sidebar-rail'

// Links carry the address's value, else the carried one, to the next page. The sidebar shows what
// the page uses: on a page that takes the key, the address (or the map the page picks itself).
export function useCarriedSearch(team?: string, shown = false) {
  const search = usePageSearch()
  const { map, vs, pageMap } = useCarry()
  // the leaf route's own search lists every key it takes, set or not
  const takes = useMatches({ select: (m) => Object.keys(m.at(-1)?.search ?? {}) })
  const own = (key: 'map' | 'vs') => shown && takes.includes(key)
  const opponent = own('vs') ? search.vs : (search.vs ?? vs)
  return {
    ...search,
    map: own('map') ? (search.map ?? pageMap) : (search.map ?? map),
    vs: opponent === team ? undefined : opponent,
  }
}

type CardProps = {
  to: '/teams/$team/opponent' | '/teams/$team/map'
  team: string
  search: Record<string, unknown>
  rail: boolean
  tip: string
  art: ReactNode
  title: string
  lines: ReactNode
  empty: boolean
}

// the same card as the scouted team's: a picture, a name, a line, and a way to change it
function ContextCard({ to, team, search, rail, tip, art, title, lines, empty }: CardProps) {
  return (
    <RailTip on={rail} tip={tip}>
      <Link
        to={to}
        params={{ team }}
        search={search}
        aria-label={tip}
        className={cn(
          'tap group flex w-full items-center gap-3 overflow-hidden rounded-lg text-left',
          'transition-[padding] duration-(--rail-dur) ease-(--rail-ease)',
          empty
            ? 'border border-dashed border-border hover:border-brand'
            : 'bg-raised shadow-(--shadow-float) ring-1 ring-transparent hover:ring-brand',
          rail ? 'p-0' : 'p-3',
        )}
      >
        <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md">
          {art}
        </span>
        <span className="rail-fade min-w-0 flex-1 whitespace-nowrap">
          <span
            className={cn(
              'block truncate font-semibold group-hover:text-brand-2',
              empty && 'font-medium text-muted-foreground',
            )}
          >
            {title}
          </span>
          {lines}
        </span>
        <ChevronsUpDown
          aria-hidden
          className="rail-fade size-4 shrink-0 text-muted-foreground group-hover:text-foreground"
        />
      </Link>
    </RailTip>
  )
}

type ContextProps = { team: string; rail?: boolean }

/** The next opponent and the map, under the scouted team; each opens its own chooser. */
export function SidebarContext({ team, rail = false }: ContextProps) {
  const search = usePageSearch()
  const carried = useCarriedSearch(team, true)
  const links = useCarriedSearch(team)
  const page = useLocation({ select: (l) => pageOf(l.pathname) })
  const { options } = useTeamList()
  const f = ok(useFilterValues(team, { window: search.window }).data)
  const back = { ...links, ...(page ? { from: `/${page}` } : {}) }
  const opp = options.find((t) => t.slug === carried.vs)
  const met = f?.opponents.find((o) => o.value === carried.vs)?.maps ?? 0
  const place = opp && teamPlace(opp)
  const played = carried.map ? (f?.maps.find((m) => m.value === carried.map)?.maps ?? 0) : f?.games
  const caption = 'block text-caption text-faint'
  return (
    <SidebarGroup className="space-y-2">
      <ContextCard
        to="/teams/$team/opponent"
        team={team}
        search={back}
        rail={rail}
        empty={!opp}
        tip={opp ? `Change the opponent: ${opp.name}` : 'Choose the next opponent'}
        art={
          opp ? (
            <TeamBadge slug={opp.slug} tag={opp.tag} className="size-10" />
          ) : (
            <Swords aria-hidden className="size-5 text-muted-foreground" />
          )
        }
        title={opp ? `vs ${opp.name}` : 'No opponent set'}
        lines={
          opp ? (
            <span className="mt-0.5 flex items-center gap-1.5 text-caption text-muted-foreground">
              {place?.flag && <Flag src={place.flag} />}
              <span className="truncate">
                {met ? `${met} ${met === 1 ? 'map' : 'maps'} met` : 'Not met in the window'}
              </span>
            </span>
          ) : (
            <span className={caption}>Choose the next opponent</span>
          )
        }
      />
      <ContextCard
        to="/teams/$team/map"
        team={team}
        search={back}
        rail={rail}
        empty={!carried.map}
        tip={carried.map ? `Change the map: ${mapTitle(carried.map)}` : 'Choose a map'}
        art={
          carried.map ? (
            <MapImage map={carried.map} width={40} height={40} />
          ) : (
            <LayoutGrid aria-hidden className="size-5 text-muted-foreground" />
          )
        }
        title={carried.map ? `on ${mapTitle(carried.map)}` : 'All maps'}
        lines={<span className={caption}>{played ?? 0} maps played</span>}
      />
    </SidebarGroup>
  )
}
