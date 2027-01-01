import type { PlayersOut, UtilityUse } from '@/api/generated'
import { snipersFirst } from '@/components/players/fights/fights-data'
import { UtilityClass } from '@/hooks/data/utility-view'

export const Use = { used: 'used', unused: 'unused' } as const
export type Use = (typeof Use)[keyof typeof Use]

const KINDS = [
  UtilityClass.smoke,
  UtilityClass.flash,
  UtilityClass.stall,
  UtilityClass.recon,
  UtilityClass.placeable,
  UtilityClass.wall,
  UtilityClass.ultimate,
  UtilityClass.other,
] as const

export type Usage = {
  maps: number
  total: number
  parts: { kind: UtilityClass; count: number }[]
}
export type PlayerUsage = Usage & { name: string; agent?: string; at?: string }

export function usageOf({ maps, kinds }: UtilityUse, use: Use): Usage {
  const parts = KINDS.map((kind) => ({
    kind,
    count: kinds.find((k) => k.kind === kind)?.[use] ?? 0,
  }))
  return { maps, parts, total: parts.reduce((sum, p) => sum + p.count, 0) }
}

const NO_USE: UtilityUse = { maps: 0, kinds: [] }

type Detailed = Pick<PlayersOut, 'players' | 'detail_five' | 'earlier'>

export function playersUsage({ players, detail_five, earlier }: Detailed, use: Use): PlayerUsage[] {
  return snipersFirst(players).map(({ name, agents }) => {
    const before = earlier.find((p) => p.name === name)
    const seen = before ?? detail_five.find((p) => p.name === name)
    return {
      name,
      agent: agents[0]?.agent,
      at: before?.team,
      ...usageOf(seen?.utility ?? NO_USE, use),
    }
  })
}

export const aMap = (count: number, { maps }: Usage) => count / Math.max(maps, 1)

export const KIND_FILL: Record<string, string> = {
  smoke: 'bg-(--kind-smoke)',
  flash: 'bg-(--kind-flash)',
  stall: 'bg-(--kind-stall)',
  recon: 'bg-(--kind-recon)',
  placeable: 'bg-(--kind-placeable)',
  wall: 'bg-(--kind-wall)',
  ultimate: 'bg-(--kind-ultimate)',
  other: 'bg-(--kind-other)',
}

export const amountText = (n: number) =>
  n > 0 && n < 0.1 ? '<0.1' : n.toLocaleString('en', { maximumFractionDigits: n < 10 ? 1 : 0 })
