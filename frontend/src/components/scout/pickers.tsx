import { useOperator, useOverview, useTeams } from '@/api/generated'
import type { Weapon } from '@/api/generated'
import { OpponentField } from './team-picker'

export function useTeamNames() {
  const teams = useTeams()
  const list = teams.data?.status === 200 ? teams.data.data : []
  return { list, name: (slug: string) => list.find((t) => t.slug === slug)?.name ?? slug }
}

/** "Against" picker: writes the `opponent` search param through the same team dialog as the sidebar. */
export const OpponentSelect = ({ label = 'Against' }: { label?: string }) => <OpponentField label={label} title={label === 'Against' ? 'Who do you play next?' : 'Which team is yours?'} />

/** The `map` search param, else the team's most played map in the window. */
export function useMapOrDefault(team: string, window: string | undefined, map: string | undefined) {
  const overview = useOverview(team, { window })
  return map ?? (overview.data?.status === 200 ? overview.data.data.maps[0]?.map : undefined)
}

export const WEAPONS: Weapon[] = ['operator', 'outlaw', 'odin', 'judge', 'marshal']
/** Fewest rounds a weapon must have been held in for its page to say anything; below it the switch greys the weapon. */
export const MIN_HELD = 8

export type WeaponRounds = { held: number; of: number; hidden: boolean }

/** Per weapon, the rounds the team held it in (and out of how many) under the page's filters, from the one `weapons` list of the Operator answer; `undefined` until it is in. */
export function useWeaponRounds(team: string, p: { window?: string; map?: string; opponent?: string }, enabled = true) {
  const q = useOperator(team, { ...p, weapon: 'operator' }, { query: { enabled } as never })
  const list = q.data?.status === 200 ? q.data.data.weapons : undefined
  return Object.fromEntries(
    WEAPONS.map((w) => {
      const h = list?.find((x) => x.weapon === w)?.held
      return [w, h ? { held: h.hidden ? 0 : h.x, of: h.n, hidden: h.hidden } : undefined]
    }),
  ) as Record<Weapon, WeaponRounds | undefined>
}
