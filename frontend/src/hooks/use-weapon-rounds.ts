import { useOperator, Weapon } from '@/api/generated'
import { WEAPONS } from '@/lib/game/weapons'
import { ok } from '@/lib/query/api'

type WeaponRounds = { held: number; of: number }

export function useWeaponRounds(
  team: string,
  p: { window?: string; map?: string; against?: string },
  enabled = true,
) {
  const q = useOperator(
    team,
    { window: p.window, map: p.map, opponent: p.against, weapon: Weapon.operator },
    { query: { enabled } },
  )
  const list = ok(q.data)?.weapons
  const rounds: Partial<Record<Weapon, WeaponRounds>> = {}
  for (const w of WEAPONS) {
    const h = list?.find((x) => x.weapon === w)?.held
    if (h) rounds[w] = { held: h.count, of: h.total }
  }
  return rounds
}
