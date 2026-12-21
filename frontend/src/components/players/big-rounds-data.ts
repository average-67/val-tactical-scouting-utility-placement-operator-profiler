import type { Player, Share } from '@/api/generated'
import { live, percentOf } from '@/lib/stats/shapes'

export type BigCell = { text: string; strength: number; tip: string }
export type BigRow = { name: string; agent?: string; cells: (BigCell | null)[] }

export const MULTIKILLS = [2, 3, 4, 5] as const
export const CLUTCHES = [1, 2, 3, 4, 5] as const
export const BIG_COLUMNS = [
  ...MULTIKILLS.map((k) => `${k}K`),
  ...CLUTCHES.map((a) => `1v${a}`),
  'Plants',
  'Defuses',
]

const rate = (s: Share) => (live(s) ? s.count / s.total : 0)

// Players' big rounds as rows of cells: counts shown, strength 0..1 by rate (multikills and spike
// work against the column's top rate, clutches by their win share). Empty cells are null.
export function bigRoundsGrid(players: Player[]): BigRow[] {
  const have = players.filter((p) => p.big_rounds)
  const multi = (p: Player, k: number) =>
    p.big_rounds!.multikills.find((m) => m.kills === k)?.rounds
  const clutch = (p: Player, a: number) => p.big_rounds!.clutches.find((c) => c.against === a)?.won
  const spike = (p: Player, i: number) => (i === 0 ? p.big_rounds!.plants : p.big_rounds!.defuses)
  const top = (get: (p: Player) => Share | undefined) =>
    Math.max(0, ...have.map((p) => rate(get(p) ?? { count: 0, total: 0 })))
  const scaled = (s: Share | undefined, max: number) =>
    s && live(s) && s.count > 0 && max > 0 ? rate(s) / max : 0
  return have.map((p) => {
    const name = p.name
    const cells: (BigCell | null)[] = [
      ...MULTIKILLS.map((k) => {
        const s = multi(p, k)
        if (!s || s.count === 0) return null
        return {
          text: String(s.count),
          strength: scaled(
            s,
            top((q) => multi(q, k)),
          ),
          tip: `${name} made ${k} kills in a round in ${s.count} of ${s.total} rounds (${percentOf(s)}%)`,
        }
      }),
      ...CLUTCHES.map((a) => {
        const s = clutch(p, a)
        if (!s || s.total === 0) return null
        return {
          text: `${s.count}/${s.total}`,
          strength: rate(s),
          tip: `${name} won 1v${a} in ${s.count} of ${s.total} rounds (${percentOf(s)}%)`,
        }
      }),
      ...[0, 1].map((i) => {
        const s = spike(p, i)
        if (!live(s) || s.count === 0) return null
        return {
          text: String(s.count),
          strength: scaled(
            s,
            top((q) => spike(q, i)),
          ),
          tip: `${name} ${i === 0 ? 'planted the spike' : 'defused the spike'} in ${s.count} of ${s.total} ${i === 0 ? 'attack' : 'defence'} rounds (${percentOf(s)}%)`,
        }
      }),
    ]
    return { name, agent: p.agents[0]?.agent, cells }
  })
}
