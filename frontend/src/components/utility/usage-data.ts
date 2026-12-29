import type { Player, UtilityUse } from '@/api/generated'
import { UtilityClass } from '@/hooks/utility-view'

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

const SHOWN_PLAYERS = 5
const MOST_LINES = 5
const STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500]

export type Usage = {
  maps: number
  total: number
  parts: { kind: UtilityClass; count: number }[]
}
export type PlayerUsage = Usage & { name: string; agent?: string }

export function usageOf({ maps, kinds }: UtilityUse, use: Use): Usage {
  const parts = KINDS.map((kind) => ({
    kind,
    count: kinds.find((k) => k.kind === kind)?.[use] ?? 0,
  }))
  return { maps, parts, total: parts.reduce((sum, p) => sum + p.count, 0) }
}

export const playersUsage = (players: Player[], use: Use): PlayerUsage[] =>
  players
    .flatMap(({ name, agents, utility }) =>
      utility ? [{ name, agent: agents[0]?.agent, ...usageOf(utility, use) }] : [],
    )
    .toSorted((a, b) => b.maps - a.maps)
    .slice(0, SHOWN_PLAYERS)

export const amountText = (n: number) =>
  n > 0 && n < 0.1 ? '<0.1' : n.toLocaleString('en', { maximumFractionDigits: n < 10 ? 1 : 0 })

export function scaleTo(most: number) {
  const step = STEPS.find((s) => most <= s * MOST_LINES) ?? STEPS.at(-1)!
  const lines = Math.max(1, Math.ceil(most / step))
  return { top: lines * step, ticks: Array.from({ length: lines + 1 }, (_, i) => i * step) }
}
