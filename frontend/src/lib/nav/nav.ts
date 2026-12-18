import { Coins, Crosshair, FileText, MapPinned } from 'lucide-react'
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
    icon: Crosshair,
  },
  { to: '/teams/$team/utility', label: 'Utility', sub: 'Placement and abilities', icon: MapPinned },
  {
    to: '/teams/$team/overview',
    label: 'Economy',
    sub: 'Which maps and buys win rounds',
    icon: Coins,
  },
  {
    to: '/teams/$team/report',
    label: 'Match report',
    sub: 'One to three printable pages for the desk',
    icon: FileText,
  },
] as const
export const NAV = [
  {
    group: 'Scout',
    items: [
      { to: START, label: 'Start' },
      { to: '/teams/$team/spots', label: 'Spots' },
      { to: '/teams/$team/players', label: 'Players' },
      { to: '/teams/$team/habits', label: 'Habits' },
      { to: '/teams/$team/veto', label: 'Map veto' },
    ],
  },
  {
    group: 'Prepare',
    items: [
      { to: '/teams/$team/counters', label: 'Counters' },
      { to: '/teams/$team/matchup', label: 'Head to head' },
    ],
  },
  {
    group: 'Other',
    items: [
      { to: '/accuracy', label: 'Accuracy' },
      { to: '/about', label: 'About' },
    ],
  },
] as const
export const TABS: readonly { to: string; label: string }[] = [
  ...FEATURED,
  ...NAV.flatMap((g) => [...g.items]),
]
export const UNSCOUTED = [
  { group: 'Other', items: [{ to: '/teams', label: 'Choose team' }, ...NAV[2].items] },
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
