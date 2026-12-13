import { useOperator, useOverview } from '@/api/generated'
import type { Weapon } from '@/api/generated'
import { OpponentField } from './team-picker'
import { ok } from '@/lib/api'

export const OpponentSelect = () => <OpponentField />

export function useMapOrDefault(team: string, window: string | undefined, map: string | undefined) {
  const overview = useOverview(team, { window })
  return map ?? [...(ok(overview.data)?.maps ?? [])].sort((a, b) => b.rounds.n - a.rounds.n)[0]?.map
}

export const WEAPONS: Weapon[] = ['operator', 'outlaw', 'odin', 'judge', 'marshal']
/** Fewest rounds a weapon must have been held in for its page to say anything; below it the switch greys the weapon. */
export const MIN_HELD = 8

export type WeaponRounds = { held: number; of: number; hidden: boolean }

export function useWeaponRounds(team: string, p: { window?: string; map?: string; opponent?: string }, enabled = true) {
  const q = useOperator(team, { ...p, weapon: 'operator' }, { query: { enabled } as never })
  const list = ok(q.data)?.weapons
  return Object.fromEntries(
    WEAPONS.map((w) => {
      const h = list?.find((x) => x.weapon === w)?.held
      return [w, h ? { held: h.hidden ? 0 : h.x, of: h.n, hidden: h.hidden } : undefined]
    }),
  ) as Record<Weapon, WeaponRounds | undefined>
}
