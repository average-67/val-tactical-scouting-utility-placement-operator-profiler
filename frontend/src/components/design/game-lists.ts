import { VetoWho } from '@/api/generated'

export const NOT_DRAWN: readonly string[] = ['GapList', 'Mirror', 'TimeDots']
export const KIND_USES = [
  'smokes',
  'flashes',
  'mollies and slows',
  'recon',
  'placeables',
  'walls',
  'ultimates',
  'other',
]

const AGENTS = ['jett', 'omen', 'sova', 'killjoy', 'raze']
const played = (map: string, count: number, total: number, picked_by: VetoWho) => ({
  map,
  score: { count, total },
  won: 2 * count > total,
  picked_by,
  agents: AGENTS,
})
export const MET = [
  [
    played('split', 13, 21, VetoWho.team),
    played('haven', 9, 22, VetoWho.opponent),
    played('lotus', 13, 24, VetoWho.both),
  ],
  [played('haven', 7, 20, VetoWho.opponent), played('split', 11, 24, VetoWho.team)],
]
