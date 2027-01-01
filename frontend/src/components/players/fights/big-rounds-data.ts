import type { Player, Share } from '@/api/generated'
import { live } from '@/lib/stats/shapes'

type BigCell = { share: Share; what: string }
type BigRow = { name: string; agent?: string; cells: (BigCell | null | undefined)[] }

export const MULTIKILLS = [2, 3, 4, 5] as const
export const CLUTCHES = [1, 2, 3, 4, 5] as const
export const BIG_COLUMNS = [
  ...MULTIKILLS.map((k) => `${k}K`),
  ...CLUTCHES.map((a) => `1v${a}`),
  'Plants',
  'Defuses',
]

const PALEST = 0.4

const steps = (heat: string, columns: readonly number[]) =>
  columns.map((_, i) => ({ heat, depth: PALEST + ((1 - PALEST) * i) / (columns.length - 1) }))

export const COLUMN_HEAT: { heat: string; depth: number }[] = [
  ...steps('var(--kind-smoke)', MULTIKILLS),
  ...steps('var(--kind-flash)', CLUTCHES),
  { heat: 'var(--kind-stall)', depth: 1 },
  { heat: 'var(--kind-recon)', depth: 1 },
]

export function bigRoundsGrid(players: Player[]): BigRow[] {
  return players.map((p) => {
    const { totals, clutches } = p
    const cell = (share: Share | undefined, what: string) =>
      share && live(share) && (share.count > 0 || what.startsWith('Won')) ? { share, what } : null
    return {
      name: p.name,
      agent: p.agents[0]?.agent,
      cells: [
        ...MULTIKILLS.map((k) =>
          cell(totals.multikills.find((m) => m.kills === k)?.rounds, `${k} kills in a round`),
        ),
        ...CLUTCHES.map((a) =>
          clutches.length
            ? cell(clutches.find((c) => c.against === a)?.won, `Won as the last alive against ${a}`)
            : undefined,
        ),
        cell(totals.plants, 'Planted the spike on attack'),
        cell(totals.defuses, 'Defused the spike on defence'),
      ],
    }
  })
}
