import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, redirect } from '@tanstack/react-router'
import { Weapon } from '@/api/generated'
import { AppShell } from '@/components/scout/shell'
import { OPEN_PATHS } from '@/lib/nav'
import { getSavedTeam } from '@/lib/saved-team'

/** Every page reads the scouted team, the window and (for matchup pages) our own team from the URL. */
export type Search = { team: string; window?: string; opponent?: string; against?: string; map?: string; side?: 'attacker' | 'defender'; player?: string; agent?: string; ability?: string; weapon?: Weapon }

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  validateSearch: (search: Record<string, unknown>): Search => ({
    team: typeof search.team === 'string' ? search.team : (undefined as unknown as string),
    // an empty `?window=` means no window, not a window named ''
    window: (typeof search.window === 'string' || typeof search.window === 'number') && String(search.window) ? String(search.window) : undefined,
    opponent: typeof search.opponent === 'string' ? search.opponent : undefined,
    against: typeof search.against === 'string' ? search.against : undefined,
    map: typeof search.map === 'string' ? search.map : undefined,
    side: search.side === 'attacker' || search.side === 'defender' ? search.side : undefined,
    player: typeof search.player === 'string' ? search.player : undefined,
    agent: typeof search.agent === 'string' ? search.agent : undefined,
    ability: typeof search.ability === 'string' ? search.ability : undefined,
    weapon: typeof search.weapon === 'string' && Object.hasOwn(Weapon, search.weapon) && search.weapon !== 'operator' ? (search.weapon as Weapon) : undefined,
  }),
  beforeLoad: ({ location, search }) => {
    if (search.team || OPEN_PATHS.includes(location.pathname)) return
    const saved = getSavedTeam()
    throw redirect(saved ? { to: location.pathname as never, search: { ...search, team: saved } as never } : { to: '/teams', search: {} as never })
  },
  component: AppShell,
})
