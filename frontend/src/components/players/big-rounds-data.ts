import type { Player, Share } from '@/api/generated'
import { live } from '@/lib/stats/shapes'

type BigCell = { share: Share; what: string }
type BigRow = { name: string; agent?: string; cells: (BigCell | null)[] }

export const MULTIKILLS = [2, 3, 4, 5] as const
export const CLUTCHES = [1, 2, 3, 4, 5] as const
export const BIG_COLUMNS = [
  ...MULTIKILLS.map((k) => `${k}K`),
  ...CLUTCHES.map((a) => `1v${a}`),
  'Plants',
  'Defuses',
]

const shade = (colour: string, step: number) =>
  `color-mix(in oklab, var(${colour}) ${20 + 10 * step}%, var(--track))`

export const COLUMN_COLOURS = [
  ...MULTIKILLS.map((_, i) => shade('--chart-1', i)),
  ...CLUTCHES.map((_, i) => shade('--chart-2', i)),
]

export function bigRoundsGrid(players: Player[]): BigRow[] {
  return players.flatMap((p) => {
    const big = p.big_rounds
    if (!big) return []
    const cell = (share: Share | undefined, what: string) =>
      share && live(share) && (share.count > 0 || what.startsWith('Won')) ? { share, what } : null
    return {
      name: p.name,
      agent: p.agents[0]?.agent,
      cells: [
        ...MULTIKILLS.map((k) =>
          cell(big.multikills.find((m) => m.kills === k)?.rounds, `${k} kills in a round`),
        ),
        ...CLUTCHES.map((a) =>
          cell(
            big.clutches.find((c) => c.against === a)?.won,
            `Won as the last alive against ${a}`,
          ),
        ),
        cell(big.plants, 'Planted the spike on attack'),
        cell(big.defuses, 'Defused the spike on defence'),
      ],
    }
  })
}
