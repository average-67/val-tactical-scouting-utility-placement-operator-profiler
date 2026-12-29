import { Link, useLocation, useMatches } from '@tanstack/react-router'
import { ChevronsUpDown, Swords } from 'lucide-react'
import type { ReactNode } from 'react'
import { useFilterValues } from '@/api/generated'
import { Flag } from '@/components/shared/player-flag'
import { TeamBadge } from '@/components/teams/team-badge'
import { usePageSearch, useTeamList } from '@/hooks/use-teams'
import { useCarry } from '@/lib/nav/carry'
import { pageOf, tabOf, USES } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { teamPlace } from '@/lib/teams/team-info'
import { cn } from '@/lib/utils'
import { SidebarGroup } from '@/components/ui/sidebar'
import { unitCount } from '@/lib/text/units'

/** The next opponent: the page's own, else the one chosen before. Filters never leave the page they are set on. */
export function useOpponent(team?: string, shown = false) {
  const { vs } = usePageSearch()
  const kept = useCarry((s) => s.vs)
  // the leaf route's own search lists every key it takes, set or not
  const own = useMatches({ select: (m) => 'vs' in (m.at(-1)?.search ?? {}) })
  const opponent = shown && own ? vs : (vs ?? kept)
  return opponent === team ? undefined : opponent
}

/** What goes along to another page: only the opponent. */
export const useCarriedSearch = (team?: string, shown = false) => ({ vs: useOpponent(team, shown) })

type RowProps = {
  team: string
  search: Record<string, unknown>
  rail: boolean
  tip: string
  art: ReactNode
  title: string
  lines: ReactNode
  empty: boolean
  off?: boolean
  need?: boolean
}

function ContextRow({ team, search, rail, tip, art, title, lines, empty, off, need }: RowProps) {
  return (
    <Link
      to="/teams/$team/opponent"
      params={{ team }}
      search={search}
      className={cn(
        'tap group flex w-full items-center gap-3 text-left',
        'transition-[padding] duration-(--rail-dur) ease-(--rail-ease)',
        'hover:bg-accent-tint',
        rail ? 'p-0' : 'px-3 py-2',
      )}
    >
      <span className="sr-only">{tip}. </span>
      <span
        className={cn(
          'grid size-9 shrink-0 place-items-center overflow-hidden rounded-md',
          off && 'opacity-40 grayscale',
          need && 'outline-1 outline-offset-1 outline-accent-text outline-dashed',
        )}
      >
        {art}
      </span>
      <span className="rail-fade min-w-0 flex-1 whitespace-nowrap">
        <span
          className={cn(
            'block truncate font-semibold group-hover:text-brand-2',
            (empty || off) && 'font-medium text-muted-foreground',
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
  )
}

type ContextProps = { team: string; rail?: boolean }

export function SidebarContext({ team, rail = false }: ContextProps) {
  const search = usePageSearch()
  const vs = useOpponent(team, true)
  const next = useOpponent(team)
  const page = useLocation({ select: (l) => pageOf(l.pathname) })
  const tab = useLocation({ select: (l) => tabOf(l.pathname) })
  const use = tab && USES[tab]
  const { options } = useTeamList()
  const f = ok(useFilterValues(team, { window: search.window }).data)
  const back = { ...search, vs: next, ...(page ? { from: `/${page}` } : {}) }
  const opp = options.find((t) => t.slug === vs)
  const met = f?.opponents.find((o) => o.value === vs)?.games ?? 0
  const place = opp && teamPlace(opp)
  const caption = 'block truncate text-caption text-faint'
  const need = 'block truncate text-caption font-medium text-accent-text'
  const vsState = !use?.vs && opp ? 'off' : use?.vs === 'needs' && !opp ? 'need' : undefined
  return (
    <SidebarGroup>
      <div className="overflow-hidden rounded-lg bg-raised shadow-(--shadow-float) ring-1 ring-transparent">
        <ContextRow
          team={team}
          search={back}
          rail={rail}
          empty={!opp}
          off={vsState === 'off'}
          need={vsState === 'need'}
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
            vsState === 'need' ? (
              <span className={need}>Pick an opponent</span>
            ) : opp ? (
              <span className="mt-0.5 flex items-center gap-1.5 text-caption text-muted-foreground">
                {place?.flag && <Flag src={place.flag} />}
                <span className="truncate">
                  {met
                    ? `${unitCount(met)} met`
                    : f && `Not met ${search.window === 'all' ? 'yet' : 'in this window'}`}
                </span>
              </span>
            ) : (
              <span className={caption}>Choose the next opponent</span>
            )
          }
        />
      </div>
    </SidebarGroup>
  )
}
