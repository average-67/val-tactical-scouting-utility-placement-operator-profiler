import type { GunPick, Player, Share } from '@/api/generated'

const KILL_COLUMNS = 6

const pick = (p: Player, kind: string, weapon?: string): GunPick | undefined =>
  p.guns.find((g) => g.kind === kind && (!weapon || g.weapon === weapon))

// Vandal and Phantom rounds over the rounds he held either; undefined without a rifle round.
export function rifleSplit(p: Player): { vandal: Share; phantom: Share } | undefined {
  const total = pick(p, 'rifle')?.rounds.total ?? 0
  if (total === 0) return undefined
  const of = (w: string): Share => ({ count: pick(p, 'rifle', w)?.rounds.count ?? 0, total })
  return { vandal: of('vandal'), phantom: of('phantom') }
}

// The pistol he held most in pistol rounds.
export const pistolOf = (p: Player) => pick(p, 'pistol')

// The weapons the team kills with most, most kills first, ties by name.
export function killColumns(players: Player[], limit = KILL_COLUMNS): string[] {
  const n = new Map<string, number>()
  players.forEach((p) =>
    p.weapon_kills.forEach((k) => n.set(k.weapon, (n.get(k.weapon) ?? 0) + k.kills.count)),
  )
  return [...n.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([w]) => w)
}
