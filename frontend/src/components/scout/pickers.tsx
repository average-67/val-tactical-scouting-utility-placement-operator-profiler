import { useNavigate, useSearch } from '@tanstack/react-router'
import { useMaps, useOperator, useOverview, useTeams } from '@/api/generated'
import type { Weapon } from '@/api/generated'
import { mapTitle } from '@/lib/format'
import { OpponentField } from './team-picker'

export function useTeamNames() {
  const teams = useTeams()
  const list = teams.data?.status === 200 ? teams.data.data : []
  return { list, name: (slug: string) => list.find((t) => t.slug === slug)?.name ?? slug }
}

/** "Against" picker: writes the `opponent` search param through the same team dialog as the sidebar. */
export const OpponentSelect = ({ label = 'Against' }: { label?: string }) => <OpponentField label={label} title={label === 'Against' ? 'Who do you play next?' : 'Which team is yours?'} />

/** Map picker: writes the `map` search param; `required` drops the all-maps choice. */
export function MapSelect({ required, fallback }: { required?: boolean; fallback?: string }) {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const maps = useMaps()
  const list = maps.data?.status === 200 ? maps.data.data : []
  return (
    <label className="flex items-center gap-2 text-label text-muted-foreground">
      Map
      <select
        className="rounded-md border border-input bg-background px-2 py-1 text-foreground"
        value={search.map ?? fallback ?? ''}
        onChange={(e) => navigate({ to: '.', search: { ...search, map: e.target.value || undefined } })}
      >
        {!required && <option value="">All maps</option>}
        {required && !search.map && !fallback && <option value="">Choose a map</option>}
        {list.map((m) => (
          <option key={m} value={m}>
            {mapTitle(m)}
          </option>
        ))}
      </select>
    </label>
  )
}

/** The `map` search param, else the team's most played map in the window. */
export function useMapOrDefault(team: string, window: string | undefined, map: string | undefined) {
  const overview = useOverview(team, { window })
  return map ?? (overview.data?.status === 200 ? overview.data.data.maps[0]?.map : undefined)
}

export const WEAPONS: Weapon[] = ['operator', 'outlaw', 'odin', 'judge', 'marshal']
/** Fewest rounds a weapon must have been held in for its page to say anything; below it the switch greys the weapon. */
export const MIN_HELD = 8

/** Per weapon, the rounds the team held it in (and out of how many) under the page's filters; `undefined` until the answer is in. Same calls as the Operator page, so they are shared. */
export function useWeaponRounds(team: string, p: { window?: string; map?: string; opponent?: string }, enabled = true) {
  const q = { operator: useOperator(team, { ...p, weapon: 'operator' }, { query: { enabled } as never }), outlaw: useOperator(team, { ...p, weapon: 'outlaw' }, { query: { enabled } as never }), marshal: useOperator(team, { ...p, weapon: 'marshal' }, { query: { enabled } as never }), odin: useOperator(team, { ...p, weapon: 'odin' }, { query: { enabled } as never }), judge: useOperator(team, { ...p, weapon: 'judge' }, { query: { enabled } as never }) }
  return Object.fromEntries(
    WEAPONS.map((w) => {
      const r = q[w].data
      if (!r) return [w, undefined]
      const h = r.status === 200 ? r.data.hold : undefined
      return [w, h ? { held: h.attacker.x + h.defender.x, of: h.attacker.n + h.defender.n } : { held: 0, of: 0 }]
    }),
  ) as Record<Weapon, { held: number; of: number } | undefined>
}
