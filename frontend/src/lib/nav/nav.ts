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
  ShieldHalf,
  Users,
} from 'lucide-react'
import type { PageSearch } from './page-search'

const START = '/teams/$team'
const PAGES = [
  'operator',
  'utility',
  'spots',
  'players',
  'habits',
  'overview',
  'veto',
  'counters',
  'matchup',
  'report',
] as const
export type PageName = (typeof PAGES)[number]

export const isPage = (v: unknown): v is PageName =>
  typeof v === 'string' && (PAGES as readonly string[]).includes(v)

// What a tab counts from the sidebar's map and opponent: needs one, uses one when set, or (left
// out) counts every map and every opponent whatever the sidebar holds.
export type Use = 'needs' | 'uses'
export type Uses = { map?: Use; vs?: Use }
export const USES: Record<PageName | 'start', Uses> = {
  start: { map: 'uses' },
  players: { map: 'uses' },
  habits: { map: 'uses' },
  spots: { map: 'uses' },
  operator: { map: 'needs' },
  utility: { map: 'needs' },
  overview: {},
  veto: { vs: 'needs' },
  matchup: { vs: 'needs' },
  report: { vs: 'needs' },
  counters: { vs: 'uses' },
}

// the tab a nav target or a path names, 'start' for the team's own page
export const tabOf = (to: string): PageName | 'start' | undefined =>
  /^\/teams\/[^/]+\/?$/.test(to) ? 'start' : pageOf(to)

// "Needs a map", "Uses the opponent", "Counts every map and opponent"
export function usesLine(u: Uses): string {
  const parts = [
    u.map && (u.map === 'needs' ? 'needs a map' : 'uses the map'),
    u.vs && (u.vs === 'needs' ? 'needs the opponent' : 'uses the opponent'),
  ].filter(Boolean)
  const line = parts.length ? parts.join(' and ') : 'counts every map and opponent'
  return line[0].toUpperCase() + line.slice(1)
}

const OPERATOR = {
  to: '/teams/$team/operator',
  label: 'Operator',
  sub: 'Operator, Outlaw, Marshal, Odin, Judge',
  brief: 'Who holds it and where',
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
  to: '/teams/$team/overview',
  label: 'Maps and economy',
  sub: 'Which maps and buys win rounds',
  brief: 'Maps and buys that win',
  icon: Coins,
} as const
const REPORT = {
  to: '/teams/$team/report',
  label: 'Match report',
  sub: 'One to three printable pages for the desk',
  brief: 'Pages for the desk',
  icon: FileText,
} as const

// the key tools, also listed on the about page
export const FEATURED = [OPERATOR, UTILITY, ECONOMY, REPORT] as const

// grouped by the coach's question: the team, its play on the map, the next match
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
  { group: 'On the map', items: [OPERATOR, UTILITY] },
  {
    group: 'Next opponent',
    items: [
      {
        to: '/teams/$team/veto',
        label: 'Map veto',
        brief: 'Bans and picks to expect',
        icon: MapIcon,
      },
      {
        to: '/teams/$team/matchup',
        label: 'Head to head',
        brief: 'Both teams side by side',
        icon: ArrowLeftRight,
      },
      {
        to: '/teams/$team/counters',
        label: 'Counters',
        brief: 'Answers to their habits',
        icon: ShieldHalf,
      },
      REPORT,
    ],
  },
] as const
export const TABS: readonly { to: string; label: string }[] = NAV.flatMap((g) => [...g.items])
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

export const chooseTarget = (page?: PageName, search: Record<string, unknown> = {}) => ({
  to: '/teams' as const,
  search: { ...search, ...(page ? { from: `/${page}` } : {}) } as PageSearch,
})
