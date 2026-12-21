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

export const FEATURED = [
  {
    to: '/teams/$team/operator',
    label: 'Operator',
    sub: 'Operator, Outlaw, Marshal, Odin, Judge',
    brief: 'Who holds it and where',
    icon: Crosshair,
  },
  {
    to: '/teams/$team/utility',
    label: 'Utility',
    sub: 'Placement and abilities',
    brief: 'Where abilities land',
    icon: MapPinned,
  },
  {
    to: '/teams/$team/overview',
    label: 'Economy',
    sub: 'Which maps and buys win rounds',
    brief: 'Maps and buys that win',
    icon: Coins,
  },
  {
    to: '/teams/$team/report',
    label: 'Match report',
    sub: 'One to three printable pages for the desk',
    brief: 'Pages for the desk',
    icon: FileText,
  },
] as const
export const NAV = [
  {
    group: 'Scout',
    items: [
      { to: START, label: 'Start', icon: House },
      { to: '/teams/$team/players', label: 'Players', icon: Users },
      { to: '/teams/$team/habits', label: 'Habits', icon: Repeat2 },
      { to: '/teams/$team/veto', label: 'Map veto', icon: MapIcon },
    ],
  },
  {
    group: 'Prepare',
    items: [
      { to: '/teams/$team/counters', label: 'Counters', icon: ShieldHalf },
      { to: '/teams/$team/matchup', label: 'Head to head', icon: ArrowLeftRight },
    ],
  },
] as const
export const TABS: readonly { to: string; label: string }[] = [
  ...FEATURED,
  ...NAV.flatMap((g) => [...g.items]),
]
export const UNSCOUTED = [
  { group: 'Scout', items: [{ to: '/teams', label: 'Choose team', icon: Search }] },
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
