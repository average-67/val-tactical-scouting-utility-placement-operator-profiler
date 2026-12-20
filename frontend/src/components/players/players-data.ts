import type { Player, Share } from '@/api/generated'
import type { Role } from '@/lib/game/val-assets'
import { percentOf, solid } from '@/lib/stats/shapes'
import { roleShare } from '@/lib/stats/role-share'

export type PlayerTop = { pl: Player; top: Player['agents'][number] }

export const ROLE_ORDER: Role[] = ['duelist', 'initiator', 'controller', 'sentinel']

const byTopShare = (a: PlayerTop, b: PlayerTop) => percentOf(b.top.maps) - percentOf(a.top.maps)

export const leanings = (players: Player[]): PlayerTop[] =>
  players
    .flatMap((pl) => {
      const top = pl.agents[0]
      return top && solid(top.maps) && percentOf(top.maps) >= 50 ? [{ pl, top }] : []
    })
    .sort(byTopShare)

export const topPlayers = (players: Player[], limit = 4): PlayerTop[] =>
  [...players]
    .flatMap((pl) => (pl.agents[0] ? [{ pl, top: pl.agents[0] }] : []))
    .sort(byTopShare)
    .slice(0, limit)

export const agentColumns = (players: Player[], limit = 10): string[] => {
  const total = new Map<string, number>()
  players.forEach((pl) =>
    pl.agents.forEach((a) => total.set(a.agent, (total.get(a.agent) ?? 0) + a.maps.count)),
  )
  return [...total.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([a]) => a)
    .slice(0, limit)
}

export const roleRows = (players: Player[]) =>
  ROLE_ORDER.map((role) => ({ role, share: roleShare(players, role) }))

export const agentRate = (pl: Player, agent: string): Share | undefined =>
  pl.agents.find((a) => a.agent === agent)?.maps
