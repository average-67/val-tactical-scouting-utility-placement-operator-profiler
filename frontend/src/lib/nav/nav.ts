import {
  ArrowLeftRight,
  Coins,
  Crosshair,
  FileText,
  House,
  Map as MapIcon,
  MapPinned,
  Repeat2,
  Search,
  Target,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { MouseEvent } from 'react'
import type { PageSearch } from './page-search'

const START = '/teams/$team'
const PAGES = [
  'operator',
  'utility',
  'spots',
  'players',
  'habits',
  'economy',
  'veto',
  'matchup',
  'forecast',
  'report',
] as const
export type PageName = (typeof PAGES)[number]

export const isPage = (v: unknown): v is PageName =>
  typeof v === 'string' && (PAGES as readonly string[]).includes(v)

// a key left out: the tab counts every map or opponent, whatever the sidebar holds
export type Use = 'needs' | 'uses'
type Uses = { map?: Use; vs?: Use }
export const USES: Record<PageName | 'start', Uses> = {
  start: { map: 'uses' },
  players: { map: 'uses' },
  habits: { map: 'uses' },
  spots: { map: 'uses' },
  operator: { map: 'needs' },
  utility: { map: 'needs' },
  economy: {},
  veto: { vs: 'needs' },
  matchup: { vs: 'needs' },
  forecast: {},
  report: { vs: 'needs' },
}

export const tabOf = (to: string): PageName | 'start' | undefined =>
  /^\/teams\/[^/]+\/?$/.test(to) ? 'start' : pageOf(to)

const WEAPONS = {
  to: '/teams/$team/operator',
  label: 'Weapons',
  sub: 'Operator holders, guns picked and kills by weapon',
  brief: 'Who holds the big guns',
  icon: Crosshair,
} as const
const UTILITY = {
  to: '/teams/$team/utility',
  label: 'Utility',
  sub: 'Placement and abilities',
  brief: 'Where abilities land',
  icon: MapPinned,
} as const
const ECONOMY = {
  to: '/teams/$team/economy',
  label: 'Economy',
  sub: 'Which buys they make and which win rounds',
  brief: 'How they spend',
  icon: Coins,
} as const
const REPORT = {
  to: '/teams/$team/report',
  label: 'Match report',
  sub: 'One to three printable pages for the desk',
  brief: 'Pages for the desk',
  icon: FileText,
} as const

export const FEATURED = [WEAPONS, UTILITY, ECONOMY, REPORT] as const

export const NAV = [
  {
    group: 'Team',
    items: [
      { to: START, label: 'Start', brief: 'The team at a glance', icon: House },
      { to: '/teams/$team/players', label: 'Players', brief: 'Who plays what', icon: Users },
      ECONOMY,
      { to: '/teams/$team/habits', label: 'Habits', brief: 'What they repeat', icon: Repeat2 },
    ],
  },
  { group: 'On the map', items: [WEAPONS, UTILITY] },
  {
    group: 'Next opponent',
    items: [
      {
        to: '/teams/$team/veto',
        label: 'Maps',
        brief: 'Bans and picks to expect',
        icon: MapIcon,
      },
      {
        to: '/teams/$team/matchup',
        label: 'Head to head',
        brief: 'Both teams side by side',
        icon: ArrowLeftRight,
      },
      REPORT,
      {
        to: '/teams/$team/forecast',
        label: 'Beat the forecast',
        brief: 'Call their maps and traps',
        icon: Target,
      },
    ],
  },
] as const
// nothing to show for a team with results only
const DETAIL_PAGES: readonly (PageName | 'start' | undefined)[] = [
  'operator',
  'utility',
  'spots',
  'habits',
  'economy',
]
export const needsDetail = (to: string) => DETAIL_PAGES.includes(tabOf(to))

/** The pages of a team, without those that need detail it does not have. */
export const navOf = (detail: boolean) =>
  detail
    ? NAV
    : NAV.map((g) => ({ ...g, items: g.items.filter((t) => !needsDetail(t.to)) })).filter(
        (g) => g.items.length > 0,
      )

export const TABS: readonly { to: string; label: string; icon: LucideIcon }[] = NAV.flatMap((g) => [
  ...g.items,
])
export const UNSCOUTED = [
  {
    group: 'Scout',
    items: [{ to: '/teams', label: 'Choose team', brief: 'Pick who to scout', icon: Search }],
  },
] as const

export const teamFromPath = (path: string) => path.match(/^(?:\/api)?\/teams\/([^/]+)/)?.[1]

export const pageOf = (pathname: string) => {
  const leaf = pathname.match(/^\/teams\/[^/]+\/([^/]+)\/?$/)?.[1]
  return isPage(leaf) ? leaf : undefined
}

export const teamTarget = (
  team: string,
  page?: PageName,
  search: Record<string, unknown> = {},
) => ({
  to: (page ? `/teams/$team/${page}` : START) as typeof START,
  params: { team },
  search: search as PageSearch,
})

export const staysInTab = (e: MouseEvent) => !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)

export const pickTarget = (
  team: string,
  page: PageName | undefined,
  { window: _window, vs, ...rest }: Record<string, unknown>,
) => teamTarget(team, page, vs === team ? rest : { ...rest, vs })

export const chooseTarget = (page?: PageName, search: Record<string, unknown> = {}) => ({
  to: '/teams' as const,
  search: { ...search, ...(page ? { from: `/${page}` } : {}) } as PageSearch,
})
