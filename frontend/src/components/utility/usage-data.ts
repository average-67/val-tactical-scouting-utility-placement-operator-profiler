import type { Player, UtilityUse } from '@/api/generated'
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

const SHOWN_PLAYERS = 5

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

export const namesWithout = (players: Player[]): string[] =>
  players.filter((p) => !p.utility).map((p) => p.name)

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
