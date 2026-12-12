import { Crosshair, MapPinned } from 'lucide-react'

export const FEATURED = [
  { to: '/operator', label: 'Operator', sub: 'Operator, Outlaw, Marshal, Odin, Judge', icon: Crosshair },
  { to: '/maps/utility', label: 'Utility', sub: 'Placement and abilities', icon: MapPinned },
] as const
export const NAV = [
  {
    group: 'Scout',
    items: [
      { to: '/', label: 'Start' },
      { to: '/spots', label: 'Spots' },
      { to: '/players', label: 'Players' },
      { to: '/habits', label: 'Habits' },
      { to: '/overview', label: 'Maps and buys' },
      { to: '/veto', label: 'Map veto' },
    ],
  },
  {
    group: 'Prepare',
    items: [
      { to: '/counters', label: 'Counters' },
      { to: '/matchup', label: 'Head to head' },
      { to: '/report', label: 'Match report' },
    ],
  },
  {
    group: 'Help',
    items: [
      { to: '/accuracy', label: 'Accuracy' },
      { to: '/about', label: 'About' },
    ],
  },
] as const
export const TABS: readonly { to: string; label: string }[] = [...FEATURED, ...NAV.flatMap((g) => [...g.items])]
export const UNSCOUTED = [{ group: 'Help', items: [{ to: '/teams', label: 'Choose team' }, ...NAV[2].items] }] as const

export const OPEN_PATHS: readonly string[] = UNSCOUTED[0].items.map((t) => t.to)
